import { useEffect, useState, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { useProductStock } from '../hooks/useProductStock';
import { useDiscount } from '../contexts/DiscountContext';
import { supabase } from '../lib/supabase';
import { PAYPAL_CONFIG } from '../config/paypal';
import { getCountryCode } from '../data/countries';
import { formatPrice } from '../utils/format';
import { sendOrderEmail } from '../utils/orderEmail';
import { recordOrder } from '../utils/orderRecord';
import { AppliedCoupon, checkCoupon, recordCouponUse, storeAppliedCoupon, unitPrice } from '../lib/coupon';
import { fetchProductIdentifiers, formatIdentifiersForCustoms } from '../lib/productIdentifiers';

declare global {
  interface Window {
    paypal: any;
  }
}

export function PaymentPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { applyDiscount } = useDiscount();
  const [paypalScriptLoaded, setPaypalScriptLoaded] = useState(false);
  const paypalButtonsContainer = useRef<HTMLDivElement>(null);
  const [paypalError, setPaypalError] = useState<string | null>(null);
  const [processingOrder, setProcessingOrder] = useState(false);
  
  // Get order data from location state
  const orderData = location.state;

  if (!orderData) {
    // Redirect back to checkout if no order data
    useEffect(() => {
      navigate('/checkout');
    }, [navigate]);
    return null;
  }

  const { items, shippingInfo, shipping } = orderData;
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(orderData.coupon ?? null);
  const [couponDropped, setCouponDropped] = useState(false);
  
  // Get latest prices from Supabase for each item (already discounted in database)
  const [itemsWithPrices, setItemsWithPrices] = useState(items);
  const [pricesLoaded, setPricesLoaded] = useState(false);
  
  useEffect(() => {
    const fetchLatestPrices = async () => {
      const identifiersPromise = fetchProductIdentifiers(items.map((item: any) => item.id));
      const updatedItems = await Promise.all(
        items.map(async (item: any) => {
          const { data } = await supabase
            .from('products')
            .select('price')
            .eq('id', item.id)
            .single();
          
          return {
            ...item,
            currentPrice: data?.price ?? item.price
          };
        })
      );
      const identifiers = await identifiersPromise;
      // The code may have been switched off or used up since checkout
      if (orderData.coupon) {
        const percent = await checkCoupon(orderData.coupon.code);
        if (percent !== orderData.coupon.percent) {
          const next = percent ? { code: orderData.coupon.code, percent } : null;
          setCoupon(next);
          storeAppliedCoupon(next);
          if (!percent) setCouponDropped(true);
        }
      }
      setItemsWithPrices(updatedItems.map((item: any) => ({
        ...item,
        identifiers: identifiers[item.id]
      })));
      setPricesLoaded(true);
    };
    
    fetchLatestPrices();
  }, [items]);

  // Build PayPal line items and compute item_total from the same rounded values
  // so PayPal's ITEM_TOTAL check is guaranteed to pass.
  const buildPaypalData = () => {
    const items = itemsWithPrices.map((item: any) => ({
      name: item.title.substring(0, 127),
      unit_amount: {
        currency_code: PAYPAL_CONFIG.CURRENCY,
        value: unitPrice(item.currentPrice ?? item.price, applyDiscount, coupon).toString()
      },
      quantity: item.quantity.toString(),
      category: 'PHYSICAL_GOODS',
      // M-PID, so the transaction in PayPal shows which product was sold
      ...(item.identifiers ? { sku: item.identifiers.merchantProductId } : {})
    }));
    const itemTotal = items.reduce((sum: number, pi: any) => {
      return sum + parseFloat(pi.unit_amount.value) * parseInt(pi.quantity);
    }, 0);
    return { items, itemTotal };
  };

  const paypalDataRef = useRef(buildPaypalData());
  paypalDataRef.current = buildPaypalData();
  const itemsTotal = paypalDataRef.current.itemTotal;
  const itemsBeforeCoupon = itemsWithPrices.reduce(
    (sum: number, item: any) => sum + unitPrice(item.currentPrice ?? item.price, applyDiscount, null) * item.quantity, 0
  );
  const subtotal = itemsTotal;
  const total = itemsTotal + shipping;
  const couponRef = useRef(coupon);
  couponRef.current = coupon;
  const itemsWithPricesRef = useRef(itemsWithPrices);
  itemsWithPricesRef.current = itemsWithPrices;

  const sendOrderConfirmation = (paypalOrderData: any) => {
    const capture = paypalOrderData?.purchase_units?.[0]?.payments?.captures?.[0];
    const payerName = paypalOrderData?.payer?.name;
    return sendOrderEmail(paypalOrderData?.id || `unknown-${Date.now()}`, {
      order_id: paypalOrderData?.id || 'unknown',
      paypal_transaction_id: capture?.id || '',
      payment_status: capture?.status || paypalOrderData?.status || '',
      customer_name: `${shippingInfo.firstName} ${shippingInfo.lastName}`,
      customer_email: paypalOrderData?.payer?.email_address || '',
      paypal_payer_name: payerName ? `${payerName.given_name || ''} ${payerName.surname || ''}`.trim() : '',
      customer_phone: shippingInfo.phone,
      shipping_firstName: shippingInfo.firstName,
      shipping_lastName: shippingInfo.lastName,
      shipping_phone: shippingInfo.phone,
      shipping_address: shippingInfo.address + (shippingInfo.address2 ? `\n${shippingInfo.address2}` : ''),
      shipping_city: shippingInfo.city,
      shipping_state: shippingInfo.state,
      shipping_zip: shippingInfo.zipCode,
      shipping_country: shippingInfo.country,
      items_list: itemsWithPricesRef.current
        .map((item: any) => `${item.title} (${item.quantity}x)\n${formatIdentifiersForCustoms(item.identifiers)}`)
        .join('\n\n'),
      subtotal: couponRef.current
        ? `${formatPrice(paypalDataRef.current.itemTotal)} (coupon ${couponRef.current.code}, -${couponRef.current.percent}%)`
        : formatPrice(paypalDataRef.current.itemTotal),
      shipping_cost: formatPrice(shipping),
      total: formatPrice(paypalDataRef.current.itemTotal + shipping)
    });
  };

  // Saves the order for the admin panel (export invoice). Unit prices are the ones PayPal
  // charged, taken from the same line items that were sent to PayPal.
  const saveOrder = (paypalOrderData: any) => {
    const capture = paypalOrderData?.purchase_units?.[0]?.payments?.captures?.[0];
    const payerName = paypalOrderData?.payer?.name;
    const paidItems = paypalDataRef.current.items;
    return recordOrder({
      paypal_order_id: paypalOrderData?.id || `unknown-${Date.now()}`,
      paypal_capture_id: capture?.id || '',
      payment_status: capture?.status || paypalOrderData?.status || '',
      payer_email: paypalOrderData?.payer?.email_address || '',
      payer_name: payerName ? `${payerName.given_name || ''} ${payerName.surname || ''}`.trim() : '',
      first_name: shippingInfo.firstName,
      last_name: shippingInfo.lastName,
      phone: `${shippingInfo.countryCode || ''} ${shippingInfo.phone}`.trim(),
      address: shippingInfo.address,
      address2: shippingInfo.address2 || '',
      city: shippingInfo.city,
      state: shippingInfo.state,
      zip_code: shippingInfo.zipCode,
      country: shippingInfo.country,
      country_code: getCountryCode(shippingInfo.country),
      currency: PAYPAL_CONFIG.CURRENCY,
      subtotal: paypalDataRef.current.itemTotal,
      shipping,
      total: parseFloat((paypalDataRef.current.itemTotal + shipping).toFixed(2)),
      items: itemsWithPricesRef.current.map((item: any, index: number) => ({
        product_id: item.id,
        title: item.title,
        quantity: item.quantity,
        unit_price: parseFloat(paidItems[index]?.unit_amount.value ?? item.price)
      }))
    });
  };

  // Load PayPal script only once when component mounts
  useEffect(() => {
    setPaypalError(null);
    if (!window.paypal) {
      const script = document.createElement('script');
      script.src = `https://www.paypal.com/sdk/js?client-id=${
        PAYPAL_CONFIG.MODE === 'sandbox' ? PAYPAL_CONFIG.SANDBOX_CLIENT_ID : PAYPAL_CONFIG.LIVE_CLIENT_ID
      }&currency=${PAYPAL_CONFIG.CURRENCY}&intent=capture&disable-funding=credit,card&components=buttons`;
      script.async = true;

      script.onload = () => {
        setPaypalScriptLoaded(true);
      };

      script.onerror = () => {
        console.error('Failed to load PayPal SDK script');
        setPaypalError('Failed to load PayPal SDK. Please refresh the page and try again.');
      };

      document.body.appendChild(script);

      return () => {
        document.body.removeChild(script);
      };
    } else {
      // PayPal is already loaded
      setPaypalScriptLoaded(true);
    }
  }, []); // Empty dependency array ensures script is loaded only once

  // Initialize PayPal buttons after script loads AND prices are fetched
  useEffect(() => {
    if (paypalScriptLoaded && pricesLoaded && window.paypal && paypalButtonsContainer.current) {
      // Clear existing buttons
      paypalButtonsContainer.current.innerHTML = '';
      
      window.paypal
        .Buttons({
          style: {
            layout: 'horizontal',
            color: 'blue',
            shape: 'rect',
            label: 'pay',
            height: 40
          },
          createOrder: (_data: any, actions: any) => {
            console.log('Creating PayPal order...');
            const { items: ppItems, itemTotal } = paypalDataRef.current;
            return actions.order.create({
              intent: PAYPAL_CONFIG.INTENT,
              purchase_units: [{
                reference_id: 'default',
                amount: {
                  currency_code: PAYPAL_CONFIG.CURRENCY,
                  value: parseFloat((itemTotal + shipping).toFixed(2)).toString(),
                  breakdown: {
                    item_total: {
                      currency_code: PAYPAL_CONFIG.CURRENCY,
                      value: parseFloat(itemTotal.toFixed(2)).toString()
                    },
                    shipping: {
                      currency_code: PAYPAL_CONFIG.CURRENCY,
                      value: parseFloat(shipping.toFixed(2)).toString()
                    }
                  }
                },
                items: ppItems,
                description: `Order from Custom RC Parts - ${items.length} item(s)`,
                shipping: {
                  name: {
                    full_name: `${shippingInfo.firstName} ${shippingInfo.lastName}`
                  },
                  address: {
                    address_line_1: shippingInfo.address,
                    address_line_2: shippingInfo.address2 || undefined,
                    admin_area_2: shippingInfo.city,
                    admin_area_1: shippingInfo.state,
                    postal_code: shippingInfo.zipCode,
                    country_code: getCountryCode(shippingInfo.country)
                  }
                }
              }]
            }).catch((error: any) => {
              console.error('PayPal createOrder error:', error);
              setPaypalError('Failed to create PayPal order. Please try again.');
              throw error;
            });
          },
          onApprove: async (_data: any, actions: any) => {
            setProcessingOrder(true);
            let order: any;
            try {
              console.log('Capturing PayPal order...');
              order = await actions.order.capture();
              console.log('PayPal order captured:', order);
            } catch (error) {
              console.error('PayPal capture error:', error);
              setProcessingOrder(false);
              setPaypalError('Your payment could not be completed. Please try again.');
              return;
            }

            // The money is taken at this point. Start the order email and saving the order
            // first so nothing below can delay or prevent them, and update stock alongside.
            const emailSent = sendOrderConfirmation(order);
            const orderSaved = saveOrder(order);
            const usedCoupon = couponRef.current;
            const couponNoted = usedCoupon && order?.id ? recordCouponUse(usedCoupon.code, order.id) : Promise.resolve(true);
            storeAppliedCoupon(null);
            const stockUpdates = items.map(async (item: any) => {
              const { error } = await supabase.rpc('update_product_stock', {
                product_id: item.id,
                quantity: item.quantity
              });
              if (error) {
                // Don't fail the order, payment was successful
                console.error('Error updating stock:', error);
              }
            });

            await Promise.allSettled([emailSent, orderSaved, couponNoted, ...stockUpdates]);
            navigate('/checkout/success');
          },
          onError: (err: any) => {
            console.error('PayPal error:', err);
            setPaypalError('There was a problem processing your payment. Please check your PayPal account and try again.');
          },
          onCancel: (data: any) => {
            console.log('PayPal payment cancelled:', data);
            setPaypalError('Payment was cancelled. You can try again when ready.');
          }
        })
        .render(paypalButtonsContainer.current)
        .catch((error: any) => {
          console.error('PayPal render error:', error);
          setPaypalError('Failed to load PayPal buttons. Please refresh the page and try again.');
        });
    }
  }, [paypalScriptLoaded, pricesLoaded, shipping, navigate]);

  return (
    <>
      <Header />
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto">
            <h1 className="text-2xl font-bold mb-8">Payment</h1>

            <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
              <h2 className="text-lg font-semibold mb-4">Order Summary</h2>
              <div className="space-y-4">
                {items.map((item: any) => (
                  <div key={item.id} className="flex items-center gap-4 py-4 border-b last:border-b-0">
                    <img 
                      src={item.image} 
                      alt={item.title}
                      className="w-20 h-20 object-cover rounded-md"
                    />
                    <div className="flex-1">
                      <h3 className="font-medium">{item.title}</h3>
                      <p className="text-gray-500">Quantity: {item.quantity}</p>
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="mt-6 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Subtotal</span>
                  <span>€{formatPrice(coupon ? itemsBeforeCoupon : subtotal)}</span>
                </div>
                {coupon && itemsBeforeCoupon - subtotal > 0 && (
                  <div className="flex justify-between text-sm text-green-700">
                    <span>Coupon {coupon.code} (-{coupon.percent}%)</span>
                    <span>-€{formatPrice(itemsBeforeCoupon - subtotal)}</span>
                  </div>
                )}
                {couponDropped && (
                  <p className="text-sm text-amber-700">Your coupon code is no longer valid, so it was removed.</p>
                )}
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Shipping</span>
                  <span>€{formatPrice(shipping)}</span>
                </div>
                <div className="flex justify-between text-lg font-medium pt-4 border-t">
                  <span>Total</span>
                  <span>€{formatPrice(total)}</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-lg p-6">
              <h2 className="text-lg font-semibold mb-4">Complete Payment</h2>
              <p className="text-gray-600 mb-6">
                Complete your purchase securely with PayPal.
              </p>
              
              {paypalError && (
                <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-red-700">{paypalError}</p>
                  <button
                    onClick={() => {
                      setPaypalError(null);
                      window.location.reload();
                    }}
                    className="mt-2 text-sm text-red-600 hover:text-red-800 underline"
                  >
                    Refresh page and try again
                  </button>
                </div>
              )}
              
              {!paypalScriptLoaded && !paypalError && (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                  <span className="ml-2 text-gray-600">Loading PayPal...</span>
                </div>
              )}
              
              {processingOrder && (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                  <span className="ml-2 text-gray-600">Processing your order, please don't close this page...</span>
                </div>
              )}

              <div ref={paypalButtonsContainer} className={processingOrder ? 'hidden' : undefined}></div>
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
}
