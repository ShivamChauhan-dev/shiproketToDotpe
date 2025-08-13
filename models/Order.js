/**
 * Order Model
 * Represents complete order information from Shiprocket with notification tracking
 */

class Order {
  constructor(orderData) {
    // Basic order information - handle both new API data and existing DB data
    this.order_id = orderData.order_id || orderData.id;
    this.channel_order_id = orderData.channel_order_id;
    this.channel_id = orderData.channel_id;
    this.channel_name = orderData.channel_name;
    this.base_channel_code = orderData.base_channel_code;
    
    // Order dates - handle both created_at and channel_created_at
    this.order_date = orderData.created_at || orderData.channel_created_at;
    this.created_at_shiprocket = orderData.created_at;
    this.updated_at_shiprocket = orderData.updated_at;
    
    this.pickup_location = orderData.pickup_location;
    this.comment = orderData.comment || '';
    this.reseller_name = orderData.others?.reseller_name || '';
    this.company_name = orderData.others?.company_name || '';
    
    // Customer information
    this.customer_name = orderData.customer_name;
    this.customer_email = orderData.customer_email;
    this.customer_phone = orderData.customer_phone;
    this.customer_address = orderData.customer_address;
    this.customer_address_2 = orderData.customer_address_2;
    this.customer_city = orderData.customer_city;
    this.customer_state = orderData.customer_state;
    this.customer_country = orderData.customer_country;
    this.customer_pincode = orderData.customer_pincode;
    this.customer_alternate_phone = orderData.customer_alternate_phone;
    
    // Billing information from others object
    this.billing_customer_name = orderData.others?.billing_name || orderData.customer_name;
    this.billing_address = orderData.others?.billing_address || orderData.customer_address;
    this.billing_city = orderData.others?.billing_city || orderData.customer_city;
    this.billing_pincode = orderData.others?.billing_pincode || orderData.customer_pincode;
    this.billing_state = orderData.others?.billing_state || orderData.customer_state;
    this.billing_country = orderData.others?.billing_country || orderData.customer_country;
    this.billing_email = orderData.others?.billing_email || orderData.customer_email;
    this.billing_phone = orderData.others?.billing_phone || orderData.customer_phone;
    
    // Products information
    this.products = orderData.products || [];
    this.order_items = orderData.others?.order_items || [];
    this.product_quantity = orderData.product_quantity || orderData.others?.quantity || 0;
    
    // Payment and pricing
    this.payment_method = orderData.payment_method;
    this.payment_status = orderData.payment_status;
    this.cod = orderData.cod || 0;
    this.total = parseFloat(orderData.total) || 0;
    this.tax = parseFloat(orderData.tax) || 0;
    this.shipping_charges = parseFloat(orderData.others?.shipping_charges) || 0;
    this.giftwrap_charges = parseFloat(orderData.giftwrap_charges) || 0;
    this.discount = parseFloat(orderData.discount) || 0;
    this.other_charges = parseFloat(orderData.other_charges) || 0;
    
    // Package information
    this.weight = parseFloat(orderData.others?.weight) || 0;
    this.dimensions = orderData.others?.dimensions || '';
    this.package_count = orderData.others?.package_count || 1;
    
    // Order status and tracking
    this.status = orderData.status;
    this.status_code = orderData.status_code;
    this.master_status = orderData.master_status;
    this.is_shipped = this.checkIfShipped(orderData.status);
    this.is_delivered = this.checkIfDelivered(orderData.status);
    this.activities = orderData.activities || [];
    
    // Shipping information from shipments array
    const shipment = orderData.shipments && orderData.shipments.length > 0 ? orderData.shipments[0] : {};
    this.awb_code = shipment.awb || null;
    this.courier_company_id = shipment.courier_id || null;
    this.courier_name = shipment.courier || shipment.sr_courier_name || null;
    this.shipment_id = shipment.id || null;
    this.shipped_date = shipment.shipped_date || null;
    this.delivered_date = shipment.delivered_date || null;
    this.expected_delivery_date = shipment.etd || null;
    this.pickup_scheduled_date = shipment.pickup_scheduled_date || null;
    this.pickup_token_number = shipment.pickup_token_number || null;
    this.pickup_id = shipment.pickup_id || null;
    
    // Additional tracking info
    this.sla = orderData.sla || '';
    this.zone = orderData.zone || '';
    this.rto_risk = orderData.rto_risk || '';
    this.is_international = orderData.is_international || 0;
    this.expedited = orderData.expedited || 0;
    
    // Invoice information
    this.invoice_no = orderData.invoice_no || '';
    this.eway_bill_number = orderData.eway_bill_number || '';
    
    // Notification tracking - preserve existing notifications if updating
    this.notifications = orderData.notifications || {
      order_placed: {
        sent: false,
        sent_date: null,
        response: null
      },
      order_shipped: {
        sent: false,
        sent_date: null,
        response: null
      },
      order_delivered: {
        sent: false,
        sent_date: null,
        response: null
      },
      last_notification_attempt: null,
      notification_count: 0
    };
    
    // Timestamps - preserve existing timestamps if updating
    this.created_at = orderData.created_at ? new Date(orderData.created_at) : new Date();
    this.updated_at = new Date();
    this.synced_at = new Date();
  }
  
  /**
   * Check if order is shipped
   */
  checkIfShipped(status) {
    const shippedStatuses = ['SHIPPED', 'IN TRANSIT', 'OUT FOR DELIVERY', 'DELIVERED', 'OUT FOR PICKUP'];
    return shippedStatuses.includes(status?.toUpperCase());
  }
  
  /**
   * Check if order is delivered
   */
  checkIfDelivered(status) {
    return status?.toUpperCase() === 'DELIVERED';
  }
  
  /**
   * Update order status and shipping information
   */
  updateStatus(statusData) {
    // Update status
    if (statusData.status) {
      this.status = statusData.status;
      this.is_shipped = this.checkIfShipped(statusData.status);
      this.is_delivered = this.checkIfDelivered(statusData.status);
    }
    
    if (statusData.status_code) this.status_code = statusData.status_code;
    if (statusData.master_status) this.master_status = statusData.master_status;
    
    // Update shipping information
    if (statusData.awb_code) this.awb_code = statusData.awb_code;
    if (statusData.courier_company_id) this.courier_company_id = statusData.courier_company_id;
    if (statusData.courier_name) this.courier_name = statusData.courier_name;
    if (statusData.shipment_id) this.shipment_id = statusData.shipment_id;
    if (statusData.shipped_date) this.shipped_date = statusData.shipped_date;
    if (statusData.delivered_date) this.delivered_date = statusData.delivered_date;
    if (statusData.expected_delivery_date) this.expected_delivery_date = statusData.expected_delivery_date;
    
    // Update activities if provided
    if (statusData.activities) this.activities = statusData.activities;
    
    this.updated_at = new Date();
  }
  
  /**
   * Mark notification as sent
   */
  markNotificationSent(notificationType, response = null) {
    if (this.notifications[notificationType]) {
      this.notifications[notificationType].sent = true;
      this.notifications[notificationType].sent_date = new Date();
      this.notifications[notificationType].response = response;
      this.notifications.last_notification_attempt = new Date();
      this.notifications.notification_count += 1;
      this.updated_at = new Date();
      return true;
    }
    return false;
  }
  
  /**
   * Check if notification should be sent
   */
  shouldSendNotification(notificationType) {
    switch (notificationType) {
      case 'order_placed':
        return !this.notifications.order_placed.sent;
      
      case 'order_shipped':
        return this.is_shipped && !this.notifications.order_shipped.sent && this.awb_code;
      
      case 'order_delivered':
        return this.is_delivered && !this.notifications.order_delivered.sent;
      
      default:
        return false;
    }
  }
  
  /**
   * Get notification summary
   */
  getNotificationSummary() {
    return {
      order_placed: this.notifications.order_placed.sent,
      order_shipped: this.notifications.order_shipped.sent,
      order_delivered: this.notifications.order_delivered.sent,
      total_notifications_sent: this.notifications.notification_count,
      last_notification: this.notifications.last_notification_attempt
    };
  }
  
  /**
   * Get shipping summary
   */
  getShippingSummary() {
    return {
      status: this.status,
      master_status: this.master_status,
      is_shipped: this.is_shipped,
      is_delivered: this.is_delivered,
      awb_code: this.awb_code,
      courier_name: this.courier_name,
      shipped_date: this.shipped_date,
      delivered_date: this.delivered_date,
      expected_delivery_date: this.expected_delivery_date,
      pickup_scheduled_date: this.pickup_scheduled_date,
      activities: this.activities
    };
  }
  
  /**
   * Get customer summary
   */
  getCustomerSummary() {
    return {
      name: this.customer_name,
      email: this.customer_email,
      phone: this.customer_phone,
      address: {
        address: this.customer_address,
        city: this.customer_city,
        state: this.customer_state,
        pincode: this.customer_pincode,
        country: this.customer_country
      }
    };
  }
  
  /**
   * Get products summary
   */
  getProductsSummary() {
    return {
      products: this.products.map(product => ({
        name: product.name,
        sku: product.channel_sku,
        quantity: product.quantity,
        price: product.selling_price || product.product_cost,
        mrp: product.mrp
      })),
      total_quantity: this.product_quantity,
      total_amount: this.total
    };
  }
  
  /**
   * Get order summary for notifications
   */
  getOrderSummaryForNotification() {
    const productNames = this.products.map(p => p.name).join(', ');
    
    return {
      order_id: this.order_id,
      customer_name: this.customer_name,
      customer_phone: this.customer_phone,
      products: productNames,
      total: this.total,
      status: this.status,
      awb_code: this.awb_code,
      courier_name: this.courier_name,
      expected_delivery_date: this.expected_delivery_date
    };
  }
}

module.exports = Order;