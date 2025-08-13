/**
 * Customer Model
 * Represents customer information with complete order tracking and notification status
 */

class Customer {
  constructor(orderData) {
    this.customer_id = orderData.customer_id || orderData.id;
    this.name = orderData.customer_name;
    this.email = orderData.customer_email;
    this.phone = orderData.customer_phone;
    this.address = {
      address: orderData.customer_address,
      address_2: orderData.customer_address_2,
      city: orderData.customer_city,
      state: orderData.customer_state,
      country: orderData.customer_country,
      pincode: orderData.customer_pincode
    };
    
    // Order statistics
    this.total_orders = 1;
    this.total_amount = parseFloat(orderData.total) || 0;
    this.first_order_date = orderData.created_at || orderData.channel_created_at;
    this.last_order_date = orderData.created_at || orderData.channel_created_at;
    
    // Order tracking with detailed status
    this.orders = [{
      order_id: orderData.id,
      status: orderData.status,
      total: parseFloat(orderData.total) || 0,
      order_date: orderData.created_at || orderData.channel_created_at,
      is_shipped: this.isOrderShipped(orderData.status),
      awb_code: this.getAWBFromShipments(orderData.shipments),
      courier_name: this.getCourierFromShipments(orderData.shipments),
      shipped_date: this.getShippedDateFromShipments(orderData.shipments),
      delivered_date: this.getDeliveredDateFromShipments(orderData.shipments),
      expected_delivery_date: this.getETDFromShipments(orderData.shipments),
      products: this.getProductNames(orderData.products),
      // Notification tracking
      notifications: {
        order_placed_sent: false,
        order_shipped_sent: false,
        order_delivered_sent: false,
        last_notification_date: null
      }
    }];
    
    // Overall shipping status
    this.shipping_summary = {
      total_orders: 1,
      shipped_orders: this.isOrderShipped(orderData.status) ? 1 : 0,
      delivered_orders: this.isOrderDelivered(orderData.status) ? 1 : 0,
      pending_orders: this.isOrderPending(orderData.status) ? 1 : 0
    };
    
    // Timestamps
    this.created_at = new Date();
    this.updated_at = new Date();
  }
  
  /**
   * Extract AWB code from shipments array
   */
  getAWBFromShipments(shipments) {
    if (shipments && shipments.length > 0) {
      return shipments[0].awb || null;
    }
    return null;
  }
  
  /**
   * Extract courier name from shipments array
   */
  getCourierFromShipments(shipments) {
    if (shipments && shipments.length > 0) {
      return shipments[0].courier || shipments[0].sr_courier_name || null;
    }
    return null;
  }
  
  /**
   * Extract shipped date from shipments array
   */
  getShippedDateFromShipments(shipments) {
    if (shipments && shipments.length > 0) {
      return shipments[0].shipped_date || null;
    }
    return null;
  }
  
  /**
   * Extract delivered date from shipments array
   */
  getDeliveredDateFromShipments(shipments) {
    if (shipments && shipments.length > 0) {
      return shipments[0].delivered_date || null;
    }
    return null;
  }
  
  /**
   * Extract ETD from shipments array
   */
  getETDFromShipments(shipments) {
    if (shipments && shipments.length > 0) {
      return shipments[0].etd || null;
    }
    return null;
  }
  
  /**
   * Extract product names from products array
   */
  getProductNames(products) {
    if (products && products.length > 0) {
      return products.map(p => p.name).join(', ');
    }
    return '';
  }
  
  /**
   * Check if order is shipped
   */
  isOrderShipped(status) {
    const shippedStatuses = ['SHIPPED', 'IN TRANSIT', 'OUT FOR DELIVERY', 'DELIVERED', 'OUT FOR PICKUP'];
    return shippedStatuses.includes(status?.toUpperCase());
  }
  
  /**
   * Check if order is delivered
   */
  isOrderDelivered(status) {
    return status?.toUpperCase() === 'DELIVERED';
  }
  
  /**
   * Check if order is pending
   */
  isOrderPending(status) {
    const pendingStatuses = ['NEW', 'UNFULFILLED', 'AWB_ASSIGNED', 'PICKUP_GENERATED'];
    return pendingStatuses.includes(status?.toUpperCase());
  }
  
  /**
   * Update customer with new order information
   */
  addOrder(orderData) {
    // Update statistics
    this.total_orders += 1;
    this.total_amount += parseFloat(orderData.total) || 0;
    this.last_order_date = orderData.created_at || orderData.channel_created_at;
    
    // Add new order to tracking
    const newOrder = {
      order_id: orderData.id,
      status: orderData.status,
      total: parseFloat(orderData.total) || 0,
      order_date: orderData.created_at || orderData.channel_created_at,
      is_shipped: this.isOrderShipped(orderData.status),
      awb_code: this.getAWBFromShipments(orderData.shipments),
      courier_name: this.getCourierFromShipments(orderData.shipments),
      shipped_date: this.getShippedDateFromShipments(orderData.shipments),
      delivered_date: this.getDeliveredDateFromShipments(orderData.shipments),
      expected_delivery_date: this.getETDFromShipments(orderData.shipments),
      products: this.getProductNames(orderData.products),
      notifications: {
        order_placed_sent: false,
        order_shipped_sent: false,
        order_delivered_sent: false,
        last_notification_date: null
      }
    };
    
    // Check if order already exists
    const existingOrderIndex = this.orders.findIndex(order => order.order_id === orderData.id);
    if (existingOrderIndex >= 0) {
      // Update existing order
      this.orders[existingOrderIndex] = { ...this.orders[existingOrderIndex], ...newOrder };
    } else {
      // Add new order
      this.orders.push(newOrder);
    }
    
    // Update shipping summary
    this.updateShippingSummary();
    
    this.updated_at = new Date();
  }
  
  /**
   * Update order status and shipping information
   */
  updateOrderStatus(orderId, statusData) {
    const orderIndex = this.orders.findIndex(order => order.order_id === orderId);
    if (orderIndex >= 0) {
      const order = this.orders[orderIndex];
      
      // Update status
      order.status = statusData.status || order.status;
      order.is_shipped = this.isOrderShipped(order.status);
      
      // Update AWB and courier info
      if (statusData.awb_code) order.awb_code = statusData.awb_code;
      if (statusData.courier_name) order.courier_name = statusData.courier_name;
      if (statusData.shipped_date) order.shipped_date = statusData.shipped_date;
      if (statusData.delivered_date) order.delivered_date = statusData.delivered_date;
      if (statusData.expected_delivery_date) order.expected_delivery_date = statusData.expected_delivery_date;
      
      // Update shipping summary
      this.updateShippingSummary();
      this.updated_at = new Date();
      
      return true;
    }
    return false;
  }
  
  /**
   * Mark notification as sent
   */
  markNotificationSent(orderId, notificationType) {
    const orderIndex = this.orders.findIndex(order => order.order_id === orderId);
    if (orderIndex >= 0) {
      this.orders[orderIndex].notifications[notificationType] = true;
      this.orders[orderIndex].notifications.last_notification_date = new Date();
      this.updated_at = new Date();
      return true;
    }
    return false;
  }
  
  /**
   * Update shipping summary
   */
  updateShippingSummary() {
    this.shipping_summary = {
      total_orders: this.orders.length,
      shipped_orders: this.orders.filter(order => order.is_shipped).length,
      delivered_orders: this.orders.filter(order => this.isOrderDelivered(order.status)).length,
      pending_orders: this.orders.filter(order => this.isOrderPending(order.status)).length
    };
  }
  
  /**
   * Get orders by status
   */
  getOrdersByStatus(status) {
    return this.orders.filter(order => order.status?.toUpperCase() === status?.toUpperCase());
  }
  
  /**
   * Get shipped orders with AWB
   */
  getShippedOrders() {
    return this.orders.filter(order => order.is_shipped && order.awb_code);
  }
  
  /**
   * Get orders pending notification
   */
  getOrdersPendingNotification(notificationType) {
    return this.orders.filter(order => !order.notifications[notificationType]);
  }
  
  /**
   * Get customer summary for display
   */
  getSummary() {
    return {
      name: this.name,
      phone: this.phone,
      email: this.email,
      total_orders: this.total_orders,
      total_amount: this.total_amount,
      shipping_summary: this.shipping_summary,
      recent_orders: this.orders.slice(0, 5) // Last 5 orders
    };
  }
}

module.exports = Customer;