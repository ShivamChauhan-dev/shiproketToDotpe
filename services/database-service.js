/**
 * Database Service
 * Handles all database operations for customers, orders, and order status
 */

const database = require('../config/database');
const Customer = require('../models/Customer');
const Order = require('../models/Order');
const OrderStatus = require('../models/OrderStatus');

class DatabaseService {
  
  /**
   * Helper methods for customer data processing
   */
  static getAWBFromShipments(shipments) {
    if (shipments && shipments.length > 0) {
      return shipments[0].awb || null;
    }
    return null;
  }
  
  static getCourierFromShipments(shipments) {
    if (shipments && shipments.length > 0) {
      return shipments[0].courier || shipments[0].sr_courier_name || null;
    }
    return null;
  }
  
  static getShippedDateFromShipments(shipments) {
    if (shipments && shipments.length > 0) {
      return shipments[0].shipped_date || null;
    }
    return null;
  }
  
  static getDeliveredDateFromShipments(shipments) {
    if (shipments && shipments.length > 0) {
      return shipments[0].delivered_date || null;
    }
    return null;
  }
  
  static getETDFromShipments(shipments) {
    if (shipments && shipments.length > 0) {
      return shipments[0].etd || null;
    }
    return null;
  }
  
  static getProductNames(products) {
    if (products && products.length > 0) {
      return products.map(p => p.name).join(', ');
    }
    return '';
  }
  
  static isOrderShipped(status) {
    const shippedStatuses = ['SHIPPED', 'IN TRANSIT', 'OUT FOR DELIVERY', 'DELIVERED', 'OUT FOR PICKUP'];
    return shippedStatuses.includes(status?.toUpperCase());
  }
  
  static isOrderDelivered(status) {
    return status?.toUpperCase() === 'DELIVERED';
  }
  
  static isOrderPending(status) {
    const pendingStatuses = ['NEW', 'UNFULFILLED', 'AWB_ASSIGNED', 'PICKUP_GENERATED'];
    return pendingStatuses.includes(status?.toUpperCase());
  }

  /**
   * Save customer information with complete order tracking - FIXED VERSION
   */
  static async saveCustomer(orderData) {
    try {
      const db = database.getDb();
      const customersCollection = db.collection('customers');
      
      // Check if customer already exists
      const existingCustomer = await customersCollection.findOne({
        phone: orderData.customer_phone
      });
      
      if (existingCustomer) {
        // Update existing customer - don't recreate, just update the existing data
        existingCustomer.total_orders = (existingCustomer.total_orders || 0) + 1;
        existingCustomer.total_amount = (existingCustomer.total_amount || 0) + (parseFloat(orderData.total) || 0);
        existingCustomer.last_order_date = orderData.created_at || orderData.channel_created_at;
        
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
        
        // Initialize orders array if it doesn't exist
        if (!existingCustomer.orders) {
          existingCustomer.orders = [];
        }
        
        // Check if order already exists
        const existingOrderIndex = existingCustomer.orders.findIndex(order => order.order_id === orderData.id);
        if (existingOrderIndex >= 0) {
          // Update existing order
          existingCustomer.orders[existingOrderIndex] = { ...existingCustomer.orders[existingOrderIndex], ...newOrder };
        } else {
          // Add new order
          existingCustomer.orders.push(newOrder);
        }
        
        // Update shipping summary
        existingCustomer.shipping_summary = {
          total_orders: existingCustomer.orders.length,
          shipped_orders: existingCustomer.orders.filter(order => order.is_shipped).length,
          delivered_orders: existingCustomer.orders.filter(order => this.isOrderDelivered(order.status)).length,
          pending_orders: existingCustomer.orders.filter(order => this.isOrderPending(order.status)).length
        };
        
        existingCustomer.updated_at = new Date();
        
        await customersCollection.updateOne(
          { phone: orderData.customer_phone },
          { $set: existingCustomer }
        );
        
        console.log(`✅ Updated customer: ${existingCustomer.name} (${existingCustomer.phone}) - Total orders: ${existingCustomer.total_orders}`);
        return existingCustomer;
      } else {
        // Create new customer
        const customer = new Customer(orderData);
        await customersCollection.insertOne(customer);
        console.log(`✅ Created new customer: ${customer.name} (${customer.phone})`);
        return customer;
      }
      
    } catch (error) {
      console.error('❌ Error saving customer:', error.message);
      throw error;
    }
  }
  
  /**
   * Update customer order status and notification tracking
   */
  static async updateCustomerOrderStatus(phone, orderId, statusData) {
    try {
      const db = database.getDb();
      const customersCollection = db.collection('customers');
      
      const customer = await customersCollection.findOne({ phone });
      if (!customer) {
        console.log(`⚠️ Customer not found: ${phone}`);
        return false;
      }
      
      // Find and update the specific order
      if (customer.orders && customer.orders.length > 0) {
        const orderIndex = customer.orders.findIndex(order => order.order_id === orderId);
        if (orderIndex >= 0) {
          const order = customer.orders[orderIndex];
          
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
          customer.shipping_summary = {
            total_orders: customer.orders.length,
            shipped_orders: customer.orders.filter(order => order.is_shipped).length,
            delivered_orders: customer.orders.filter(order => this.isOrderDelivered(order.status)).length,
            pending_orders: customer.orders.filter(order => this.isOrderPending(order.status)).length
          };
          
          customer.updated_at = new Date();
          
          await customersCollection.updateOne(
            { phone },
            { $set: customer }
          );
          
          console.log(`✅ Updated customer order status: ${phone} - Order: ${orderId}`);
          return true;
        }
      }
      
      return false;
    } catch (error) {
      console.error('❌ Error updating customer order status:', error.message);
      throw error;
    }
  }
  
  /**
   * Mark notification as sent for customer
   */
  static async markCustomerNotificationSent(phone, orderId, notificationType) {
    try {
      const db = database.getDb();
      const customersCollection = db.collection('customers');
      
      const customer = await customersCollection.findOne({ phone });
      if (!customer) {
        console.log(`⚠️ Customer not found: ${phone}`);
        return false;
      }
      
      // Find and update the specific order notification
      if (customer.orders && customer.orders.length > 0) {
        const orderIndex = customer.orders.findIndex(order => order.order_id === orderId);
        if (orderIndex >= 0) {
          customer.orders[orderIndex].notifications[notificationType] = true;
          customer.orders[orderIndex].notifications.last_notification_date = new Date();
          customer.updated_at = new Date();
          
          await customersCollection.updateOne(
            { phone },
            { $set: customer }
          );
          
          console.log(`✅ Marked notification sent: ${phone} - ${notificationType} for order ${orderId}`);
          return true;
        }
      }
      
      return false;
    } catch (error) {
      console.error('❌ Error marking notification sent:', error.message);
      throw error;
    }
  }

  /**
   * Save complete order information
   */
  static async saveOrder(orderData) {
    try {
      const db = database.getDb();
      const ordersCollection = db.collection('orders');
      
      // Check if order already exists
      const existingOrder = await ordersCollection.findOne({
        order_id: orderData.id
      });
      
      if (existingOrder) {
        // Update existing order
        const order = new Order(existingOrder);
        order.updateStatus(orderData);
        
        await ordersCollection.updateOne(
          { order_id: orderData.id },
          { $set: order }
        );
        
        console.log(`✅ Updated order: ${order.order_id} - Status: ${order.status}`);
        return order;
      } else {
        // Create new order
        const order = new Order(orderData);
        await ordersCollection.insertOne(order);
        console.log(`✅ Created new order: ${order.order_id} - Customer: ${order.customer_name}`);
        return order;
      }
      
    } catch (error) {
      console.error('❌ Error saving order:', error.message);
      throw error;
    }
  }
  
  /**
   * Update order status and shipping information
   */
  static async updateOrderStatus(orderId, statusData) {
    try {
      const db = database.getDb();
      const ordersCollection = db.collection('orders');
      
      const existingOrder = await ordersCollection.findOne({ order_id: orderId });
      if (!existingOrder) {
        console.log(`⚠️ Order not found: ${orderId}`);
        return false;
      }
      
      const order = new Order(existingOrder);
      order.updateStatus(statusData);
      
      await ordersCollection.updateOne(
        { order_id: orderId },
        { $set: order }
      );
      
      console.log(`✅ Updated order status: ${orderId} - ${order.status}`);
      return order;
    } catch (error) {
      console.error('❌ Error updating order status:', error.message);
      throw error;
    }
  }
  
  /**
   * Mark notification as sent for order
   */
  static async markOrderNotificationSent(orderId, notificationType, response = null) {
    try {
      const db = database.getDb();
      const ordersCollection = db.collection('orders');
      
      const existingOrder = await ordersCollection.findOne({ order_id: orderId });
      if (!existingOrder) {
        console.log(`⚠️ Order not found: ${orderId}`);
        return false;
      }
      
      const order = new Order(existingOrder);
      const updated = order.markNotificationSent(notificationType, response);
      
      if (updated) {
        await ordersCollection.updateOne(
          { order_id: orderId },
          { $set: order }
        );
        console.log(`✅ Marked order notification sent: ${orderId} - ${notificationType}`);
        return true;
      }
      
      return false;
    } catch (error) {
      console.error('❌ Error marking order notification sent:', error.message);
      throw error;
    }
  }

  /**
   * Save order status update
   */
  static async saveOrderStatus(statusData) {
    try {
      const db = database.getDb();
      const orderStatusCollection = db.collection('order_status');
      
      const orderStatus = new OrderStatus(statusData);
      await orderStatusCollection.insertOne(orderStatus);
      
      console.log(`✅ Saved order status: ${orderStatus.order_id} - ${orderStatus.current_status}`);
      return orderStatus;
    } catch (error) {
      console.error('❌ Error saving order status:', error.message);
      throw error;
    }
  }

  /**
   * Get customer by phone or customer ID
   */
  static async getCustomer(query) {
    try {
      const db = database.getDb();
      const customersCollection = db.collection('customers');
      
      const customer = await customersCollection.findOne(query);
      return customer;
    } catch (error) {
      console.error('❌ Error getting customer:', error.message);
      throw error;
    }
  }

  /**
   * Get order by order ID
   */
  static async getOrder(orderId) {
    try {
      const db = database.getDb();
      const ordersCollection = db.collection('orders');
      
      const order = await ordersCollection.findOne({ order_id: orderId });
      return order;
    } catch (error) {
      console.error('❌ Error getting order:', error.message);
      throw error;
    }
  }

  /**
   * Get all orders with pagination and filters
   */
  static async getAllOrders(page = 1, limit = 20, filters = {}) {
    try {
      const db = database.getDb();
      const ordersCollection = db.collection('orders');
      
      // Build query
      const query = {};
      if (filters.status) query.status = filters.status;
      if (filters.customer_phone) query.customer_phone = filters.customer_phone;
      if (filters.date_from || filters.date_to) {
        query.order_date = {};
        if (filters.date_from) query.order_date.$gte = filters.date_from;
        if (filters.date_to) query.order_date.$lte = filters.date_to;
      }
      
      const skip = (page - 1) * limit;
      
      const orders = await ordersCollection
        .find(query)
        .sort({ order_date: -1 })
        .skip(skip)
        .limit(limit)
        .toArray();
      
      const total = await ordersCollection.countDocuments(query);
      
      return {
        orders,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      console.error('❌ Error getting orders:', error.message);
      throw error;
    }
  }

  /**
   * Get all customers with pagination
   */
  static async getAllCustomers(page = 1, limit = 20) {
    try {
      const db = database.getDb();
      const customersCollection = db.collection('customers');
      
      const skip = (page - 1) * limit;
      
      const customers = await customersCollection
        .find({})
        .sort({ last_order_date: -1 })
        .skip(skip)
        .limit(limit)
        .toArray();
      
      const total = await customersCollection.countDocuments({});
      
      return {
        customers,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      console.error('❌ Error getting customers:', error.message);
      throw error;
    }
  }

  /**
   * Search orders by customer name, phone, or order ID
   */
  static async searchOrders(searchTerm, page = 1, limit = 20) {
    try {
      const db = database.getDb();
      const ordersCollection = db.collection('orders');
      
      const query = {
        $or: [
          { customer_name: { $regex: searchTerm, $options: 'i' } },
          { customer_phone: { $regex: searchTerm, $options: 'i' } },
          { order_id: { $regex: searchTerm, $options: 'i' } },
          { awb_code: { $regex: searchTerm, $options: 'i' } }
        ]
      };
      
      const skip = (page - 1) * limit;
      
      const orders = await ordersCollection
        .find(query)
        .sort({ order_date: -1 })
        .skip(skip)
        .limit(limit)
        .toArray();
      
      const total = await ordersCollection.countDocuments(query);
      
      return {
        orders,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      console.error('❌ Error searching orders:', error.message);
      throw error;
    }
  }

  /**
   * Get order status history
   */
  static async getOrderStatusHistory(orderId) {
    try {
      const db = database.getDb();
      const orderStatusCollection = db.collection('order_status');
      
      const statusHistory = await orderStatusCollection
        .find({ order_id: orderId })
        .sort({ current_timestamp: -1 })
        .toArray();
      
      return statusHistory;
    } catch (error) {
      console.error('❌ Error getting order status history:', error.message);
      throw error;
    }
  }

  /**
   * Get order statistics
   */
  static async getOrderStats() {
    try {
      const db = database.getDb();
      const ordersCollection = db.collection('orders');
      const customersCollection = db.collection('customers');
      
      const totalOrders = await ordersCollection.countDocuments({});
      const totalCustomers = await customersCollection.countDocuments({});
      
      const shippedOrders = await ordersCollection.countDocuments({ is_shipped: true });
      const deliveredOrders = await ordersCollection.countDocuments({ is_delivered: true });
      const pendingOrders = totalOrders - shippedOrders;
      
      // Get recent orders (last 7 days)
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      
      const recentOrders = await ordersCollection.countDocuments({
        order_date: { $gte: sevenDaysAgo.toISOString() }
      });
      
      return {
        total_orders: totalOrders,
        total_customers: totalCustomers,
        shipped_orders: shippedOrders,
        delivered_orders: deliveredOrders,
        pending_orders: pendingOrders,
        recent_orders: recentOrders
      };
    } catch (error) {
      console.error('❌ Error getting order stats:', error.message);
      throw error;
    }
  }

  /**
   * Get recent activity
   */
  static async getRecentActivity(limit = 10) {
    try {
      const db = database.getDb();
      const orderStatusCollection = db.collection('order_status');
      
      const recentActivity = await orderStatusCollection
        .find({})
        .sort({ current_timestamp: -1 })
        .limit(limit)
        .toArray();
      
      return recentActivity;
    } catch (error) {
      console.error('❌ Error getting recent activity:', error.message);
      throw error;
    }
  }

  /**
   * Get orders pending notifications
   */
  static async getOrdersPendingNotifications(notificationType) {
    try {
      const db = database.getDb();
      const ordersCollection = db.collection('orders');
      
      const query = {};
      query[`notifications.${notificationType}.sent`] = false;
      
      // Additional conditions based on notification type
      if (notificationType === 'order_shipped') {
        query.is_shipped = true;
        query.awb_code = { $ne: null };
      } else if (notificationType === 'order_delivered') {
        query.is_delivered = true;
      }
      
      const orders = await ordersCollection
        .find(query)
        .sort({ order_date: -1 })
        .toArray();
      
      return orders;
    } catch (error) {
      console.error('❌ Error getting orders pending notifications:', error.message);
      throw error;
    }
  }
}

module.exports = DatabaseService;