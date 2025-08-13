/**
 * Notification Service
 * Handles sending WhatsApp notifications via DotPe for order updates
 */

const database = require('../config/database');
const Notification = require('../models/Notification');
require('dotenv').config();

// Environment variables for DotPe
const {
  DOTPE_BASE_URL,
  DOTPE_API_KEY,
  DOTPE_WABA_NUMBER,
  DOTPE_MERCHANT_ID,
  TPL_ID_CREATED,
  TPL_ID_SHIPPED,
  TPL_ID_DELIVERED
} = process.env;

class NotificationService {
  constructor(io) {
    this.io = io;
  }

  /**
   * Phone number formatting
   */
  formatPhone(phone) {
    const digits = String(phone).replace(/\D/g, '');
    if (digits.startsWith('91') && digits.length === 12) return digits;
    if (digits.length === 10) return '91' + digits;
    return digits;
  }

  /**
   * Send DotPe WhatsApp notification
   */
  async sendDotPeNotification({ templateId, recipients, bodyParams, clientRefId }) {
    try {
      const payload = {
        template: {
          name: templateId,
          language: "en"
        },
        source: "crm",
        wabaNumber: DOTPE_WABA_NUMBER,
        recipients: recipients.map(phone => this.formatPhone(phone)),
        merchantId: parseInt(DOTPE_MERCHANT_ID)
      };

      // Add parameters if provided - ENSURE ALL ARE STRINGS
      if (bodyParams.length > 0) {
        payload.params = {
          body: bodyParams.map(param => String(param)) // Convert all to strings
        };
      }

      if (clientRefId) payload.clientRefId = clientRefId;

      console.log('🚀 Sending to DotPe:', JSON.stringify(payload, null, 2));

      const fetch = require('node-fetch');
      const response = await fetch(`${DOTPE_BASE_URL}/api/comm/public/enterprise/v1/wa/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Dotpe-Api-Key': DOTPE_API_KEY
        },
        body: JSON.stringify(payload)
      });

      const responseText = await response.text();
      console.log('📱 DotPe Response Status:', response.status);
      console.log('📱 DotPe Response:', responseText);

      if (!response.ok) {
        throw new Error(`DotPe API Error ${response.status}: ${responseText}`);
      }

      return { 
        success: true,
        status: response.status, 
        data: JSON.parse(responseText) 
      };

    } catch (error) {
      console.error('❌ DotPe Error:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Send Order Placed notification - FIXED WITH 5 PARAMETERS
   */
  async sendOrderPlacedNotification(orderData) {
    try {
      console.log(`📱 Sending Order Placed notification for order: ${orderData.order_id}`);

      // Get product names
      const products = orderData.products && orderData.products.length > 0 
        ? orderData.products.map(p => p.name).join(', ')
        : 'Your order items';

      // Prepare notification data
      const notificationData = {
        customer_phone: orderData.customer_phone,
        customer_name: orderData.customer_name,
        order_id: orderData.order_id,
        template_name: 'order_placed_neww',
        template_id: TPL_ID_CREATED,
        notification_type: 'order_placed',
        param3: products,
        param4: orderData.total,
        client_ref_id: `ORDER_PLACED_${orderData.order_id}`
      };

      // Create notification record
      const notification = new Notification(notificationData);
      
      // Save to database
      const db = database.getDb();
      await db.collection('notifications').insertOne(notification);

      // Prepare DotPe parameters for order_placed_neww template (5 params needed)
      const bodyParams = [
        String(orderData.customer_name || ''),           // {{1}} - Customer name
        String(orderData.order_id || ''),                // {{2}} - Order ID
        String(products || ''),                          // {{3}} - Items included
        String(orderData.total || '0'),                  // {{4}} - Order amount
        String(orderData.payment_method || 'Online')     // {{5}} - Payment mode
      ];

      // Send notification
      const result = await this.sendDotPeNotification({
        templateId: TPL_ID_CREATED,
        recipients: [orderData.customer_phone],
        bodyParams,
        clientRefId: notification.client_ref_id
      });

      // Update notification status
      if (result.success) {
        notification.markAsSent(result);
        console.log(`✅ Order Placed notification sent: ${orderData.order_id}`);
      } else {
        notification.markAsFailed(result.error, result);
        console.log(`❌ Order Placed notification failed: ${orderData.order_id} - ${result.error}`);
      }

      // Update in database
      await db.collection('notifications').updateOne(
        { notification_id: notification.notification_id },
        { $set: notification }
      );

      // Emit real-time event
      this.io.emit('notification_sent', {
        type: 'order_placed',
        order_id: orderData.order_id,
        customer_phone: orderData.customer_phone,
        status: notification.status,
        timestamp: new Date()
      });

      return {
        success: result.success,
        notification_id: notification.notification_id,
        status: notification.status
      };

    } catch (error) {
      console.error('❌ Error sending Order Placed notification:', error.message);
      throw error;
    }
  }

  /**
   * Send Order Shipped notification
   */
  async sendOrderShippedNotification(orderData) {
    try {
      console.log(`📱 Sending Order Shipped notification for order: ${orderData.order_id}`);

      // Check if order has shipping info
      if (!orderData.awb_code) {
        console.log(`⚠️ Order ${orderData.order_id} has no AWB code, skipping shipped notification`);
        return { success: false, reason: 'No AWB code' };
      }

      // Prepare notification data
      const notificationData = {
        customer_phone: orderData.customer_phone,
        customer_name: orderData.customer_name,
        order_id: orderData.order_id,
        template_name: 'order_shipped_new',
        template_id: TPL_ID_SHIPPED,
        notification_type: 'order_shipped',
        param3: orderData.awb_code,
        param4: orderData.courier_name || 'Our Shipping Partner',
        client_ref_id: `ORDER_SHIPPED_${orderData.order_id}`
      };

      // Create notification record
      const notification = new Notification(notificationData);
      
      // Save to database
      const db = database.getDb();
      await db.collection('notifications').insertOne(notification);

      // Prepare estimated delivery date
      const estimatedDeliveryDate = orderData.expected_delivery_date 
        ? new Date(orderData.expected_delivery_date).toLocaleDateString('en-IN')
        : 'soon';

      // Prepare DotPe parameters for order_shipped_new template (5 params)
      const bodyParams = [
        String(orderData.customer_name || ''),                    // {{1}} - Customer name
        String(orderData.order_id || ''),                         // {{2}} - Order ID
        String(orderData.awb_code || ''),                         // {{3}} - AWB code
        String(orderData.courier_name || 'Our Shipping Partner'), // {{4}} - Courier name
        String(estimatedDeliveryDate || 'soon')                   // {{5}} - Estimated delivery date
      ];

      // Send notification
      const result = await this.sendDotPeNotification({
        templateId: TPL_ID_SHIPPED,
        recipients: [orderData.customer_phone],
        bodyParams,
        clientRefId: notification.client_ref_id
      });

      // Update notification status
      if (result.success) {
        notification.markAsSent(result);
        console.log(`✅ Order Shipped notification sent: ${orderData.order_id}`);
      } else {
        notification.markAsFailed(result.error, result);
        console.log(`❌ Order Shipped notification failed: ${orderData.order_id} - ${result.error}`);
      }

      // Update in database
      await db.collection('notifications').updateOne(
        { notification_id: notification.notification_id },
        { $set: notification }
      );

      // Emit real-time event
      this.io.emit('notification_sent', {
        type: 'order_shipped',
        order_id: orderData.order_id,
        customer_phone: orderData.customer_phone,
        awb_code: orderData.awb_code,
        status: notification.status,
        timestamp: new Date()
      });

      return {
        success: result.success,
        notification_id: notification.notification_id,
        status: notification.status
      };

    } catch (error) {
      console.error('❌ Error sending Order Shipped notification:', error.message);
      throw error;
    }
  }

  /**
   * Send Order Delivered notification
   */
  async sendOrderDeliveredNotification(orderData) {
    try {
      console.log(`📱 Sending Order Delivered notification for order: ${orderData.order_id}`);

      // Get product names for review
      const productName = orderData.products && orderData.products.length > 0 
        ? orderData.products[0].name
        : 'your order';

      // Generate review URL
      const reviewUrl = `https://astrotalk.com/review/${orderData.order_id}`;

      // Prepare notification data
      const notificationData = {
        customer_phone: orderData.customer_phone,
        customer_name: orderData.customer_name,
        order_id: orderData.order_id,
        template_name: 'order_delivered',
        template_id: TPL_ID_DELIVERED,
        notification_type: 'order_delivered',
        param3: productName,
        param4: reviewUrl,
        client_ref_id: `ORDER_DELIVERED_${orderData.order_id}`
      };

      // Create notification record
      const notification = new Notification(notificationData);
      
      // Save to database
      const db = database.getDb();
      await db.collection('notifications').insertOne(notification);

      // Prepare DotPe parameters for order_delivered template (4 params)
      const bodyParams = [
        String(orderData.customer_name || ''),    // {{1}} - Customer name
        String(orderData.order_id || ''),         // {{2}} - Order ID
        String(productName || 'your order'),      // {{3}} - Product name
        String(reviewUrl || '')                   // {{4}} - Review URL
      ];

      // Send notification
      const result = await this.sendDotPeNotification({
        templateId: TPL_ID_DELIVERED,
        recipients: [orderData.customer_phone],
        bodyParams,
        clientRefId: notification.client_ref_id
      });

      // Update notification status
      if (result.success) {
        notification.markAsSent(result);
        console.log(`✅ Order Delivered notification sent: ${orderData.order_id}`);
      } else {
        notification.markAsFailed(result.error, result);
        console.log(`❌ Order Delivered notification failed: ${orderData.order_id} - ${result.error}`);
      }

      // Update in database
      await db.collection('notifications').updateOne(
        { notification_id: notification.notification_id },
        { $set: notification }
      );

      // Emit real-time event
      this.io.emit('notification_sent', {
        type: 'order_delivered',
        order_id: orderData.order_id,
        customer_phone: orderData.customer_phone,
        product_name: productName,
        status: notification.status,
        timestamp: new Date()
      });

      return {
        success: result.success,
        notification_id: notification.notification_id,
        status: notification.status
      };

    } catch (error) {
      console.error('❌ Error sending Order Delivered notification:', error.message);
      throw error;
    }
  }

  /**
   * Process notifications for an order based on its status
   */
  async processOrderNotifications(orderData) {
    try {
      const results = [];

      // Check if we already sent notifications for this order
      const db = database.getDb();
      const existingNotifications = await db.collection('notifications')
        .find({ order_id: String(orderData.order_id) })
        .toArray();

      const sentNotificationTypes = existingNotifications
        .filter(n => n.status === 'sent')
        .map(n => n.notification_type);

      // 1. Send Order Placed notification (if not sent)
      if (!sentNotificationTypes.includes('order_placed')) {
        const result = await this.sendOrderPlacedNotification(orderData);
        results.push({ type: 'order_placed', ...result });
      }

      // 2. Send Order Shipped notification (if shipped and not sent)
      if (orderData.is_shipped && 
          orderData.awb_code && 
          !sentNotificationTypes.includes('order_shipped')) {
        const result = await this.sendOrderShippedNotification(orderData);
        results.push({ type: 'order_shipped', ...result });
      }

      // 3. Send Order Delivered notification (if delivered and not sent)
      if (orderData.is_delivered && 
          !sentNotificationTypes.includes('order_delivered')) {
        const result = await this.sendOrderDeliveredNotification(orderData);
        results.push({ type: 'order_delivered', ...result });
      }

      return results;

    } catch (error) {
      console.error('❌ Error processing order notifications:', error.message);
      throw error;
    }
  }

  /**
   * Get notification statistics
   */
  async getNotificationStats() {
    try {
      const db = database.getDb();
      const notificationsCollection = db.collection('notifications');

      const totalNotifications = await notificationsCollection.countDocuments({});
      const sentNotifications = await notificationsCollection.countDocuments({ status: 'sent' });
      const failedNotifications = await notificationsCollection.countDocuments({ status: 'failed' });
      const pendingNotifications = await notificationsCollection.countDocuments({ status: 'pending' });

      // Get stats by notification type
      const orderPlacedStats = await notificationsCollection.countDocuments({ notification_type: 'order_placed', status: 'sent' });
      const orderShippedStats = await notificationsCollection.countDocuments({ notification_type: 'order_shipped', status: 'sent' });
      const orderDeliveredStats = await notificationsCollection.countDocuments({ notification_type: 'order_delivered', status: 'sent' });

      return {
        total_notifications: totalNotifications,
        sent_notifications: sentNotifications,
        failed_notifications: failedNotifications,
        pending_notifications: pendingNotifications,
        by_type: {
          order_placed: orderPlacedStats,
          order_shipped: orderShippedStats,
          order_delivered: orderDeliveredStats
        }
      };

    } catch (error) {
      console.error('❌ Error getting notification stats:', error.message);
      throw error;
    }
  }

  /**
   * Get recent notifications
   */
  async getRecentNotifications(limit = 20) {
    try {
      const db = database.getDb();
      const notifications = await db.collection('notifications')
        .find({})
        .sort({ created_at: -1 })
        .limit(limit)
        .toArray();

      return notifications.map(n => n.getSummary ? n.getSummary() : n);

    } catch (error) {
      console.error('❌ Error getting recent notifications:', error.message);
      throw error;
    }
  }
}

module.exports = NotificationService;