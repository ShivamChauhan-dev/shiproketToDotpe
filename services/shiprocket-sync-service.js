/**
 * Shiprocket Sync Service
 * Handles automatic synchronization of orders from Shiprocket API to database
 * with REAL-TIME notifications via DotPe
 */

const ShiprocketClient = require('../utils/shiprocket-client');
const databaseService = require('./database-service');

class ShiprocketSyncService {
  constructor(io) {
    this.io = io;
    this.isRunning = false;
    this.lastSyncTime = null;
    this.autoSyncInterval = null;
    this.notificationService = null;
    this.syncStats = {
      totalSynced: 0,
      newOrders: 0,
      updatedOrders: 0,
      errors: 0,
      lastError: null
    };
  }

  /**
   * Start automatic sync at specified intervals - CHANGED TO 1 MINUTE
   */
  startAutoSync(intervalMinutes = 1) {
    if (this.autoSyncInterval) {
      clearInterval(this.autoSyncInterval);
    }

    console.log(`🔄 Starting auto-sync every ${intervalMinutes} minute(s)`);
    
    // Run initial sync after 30 seconds
    setTimeout(() => {
      this.syncRecentOrders();
    }, 30 * 1000);

    // Set up recurring sync
    this.autoSyncInterval = setInterval(() => {
      this.syncRecentOrders();
    }, intervalMinutes * 60 * 1000);
  }

  /**
   * Stop automatic sync
   */
  stopAutoSync() {
    if (this.autoSyncInterval) {
      clearInterval(this.autoSyncInterval);
      this.autoSyncInterval = null;
      console.log('🛑 Auto-sync stopped');
    }
  }

  /**
   * Sync recent orders (last 24 hours) - ONLY NEW ORDERS GET NOTIFICATIONS
   */
  async syncRecentOrders() {
    if (this.isRunning) {
      console.log('⚠️ Sync already running, skipping...');
      return;
    }

    console.log('🔄 Starting recent orders sync...');
    this.isRunning = true;

    try {
      // Initialize notification service
      if (!this.notificationService) {
        const NotificationService = require('./notification-service');
        this.notificationService = new NotificationService(this.io);
      }

      // Emit sync start event
      this.io.emit('sync_status', {
        type: 'sync_started',
        message: 'Starting recent orders sync',
        timestamp: new Date()
      });

      let totalProcessed = 0;
      let newOrders = 0;
      let updatedOrders = 0;
      let errors = 0;

      // Sync first 3 pages (recent orders)
      for (let page = 1; page <= 3; page++) {
        try {
          console.log(`📄 Syncing page ${page}...`);
          
          const ordersData = await ShiprocketClient.getOrders(page, 20);
          
          if (!ordersData.data || ordersData.data.length === 0) {
            console.log(`📄 No orders on page ${page}, stopping sync`);
            break;
          }

          for (const orderData of ordersData.data) {
            try {
              const result = await this.processOrder(orderData);
              
              if (result.isNew) {
                newOrders++;
                console.log(`🆕 NEW ORDER: ${orderData.id} - ${orderData.customer_name}`);
                
                // IMMEDIATELY send notification for new order
                await this.sendImmediateNotification(result.order);
              } else {
                updatedOrders++;
                
                // Check if existing order needs notifications (shipped/delivered)
                await this.checkExistingOrderNotifications(result.order);
              }
              
              totalProcessed++;

              // Emit real-time update
              this.io.emit('order_synced', {
                type: 'recent_sync',
                order: {
                  order_id: orderData.id,
                  customer_name: orderData.customer_name,
                  customer_phone: orderData.customer_phone,
                  status: orderData.status,
                  total: orderData.total,
                  is_new: result.isNew
                },
                timestamp: new Date()
              });

              // Small delay to prevent overwhelming
              await new Promise(resolve => setTimeout(resolve, 100));

            } catch (orderError) {
              console.error(`❌ Error processing order ${orderData.id}:`, orderError.message);
              errors++;
            }
          }

          // Delay between pages
          await new Promise(resolve => setTimeout(resolve, 1000));

        } catch (pageError) {
          console.error(`❌ Error syncing page ${page}:`, pageError.message);
          errors++;
        }
      }

      // Update stats
      this.syncStats.totalSynced += totalProcessed;
      this.syncStats.newOrders += newOrders;
      this.syncStats.updatedOrders += updatedOrders;
      this.syncStats.errors += errors;
      this.lastSyncTime = new Date();

      console.log(`✅ Recent sync completed: ${newOrders} new, ${updatedOrders} updated, ${errors} errors`);

      // Emit completion event
      this.io.emit('sync_status', {
        type: 'sync_completed',
        message: 'Recent orders sync completed',
        stats: {
          totalProcessed,
          newOrders,
          updatedOrders,
          errors
        },
        timestamp: new Date()
      });

      return {
        success: true,
        totalProcessed,
        newOrders,
        updatedOrders,
        errors
      };

    } catch (error) {
      console.error('❌ Recent sync failed:', error.message);
      this.syncStats.lastError = error.message;
      
      this.io.emit('sync_status', {
        type: 'sync_error',
        message: 'Recent orders sync failed',
        error: error.message,
        timestamp: new Date()
      });

      throw error;
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Send immediate notification for NEW order
   */
  async sendImmediateNotification(order) {
    try {
      console.log(`📱 Sending IMMEDIATE notification for NEW order: ${order.order_id}`);

      // Send order placed notification immediately
      const result = await this.notificationService.sendOrderPlacedNotification(order);
      
      if (result.success) {
        console.log(`✅ IMMEDIATE notification sent successfully for order: ${order.order_id}`);
        
        // Emit real-time notification event
        this.io.emit('notification_sent', {
          type: 'order_placed',
          order_id: order.order_id,
          customer_name: order.customer_name,
          customer_phone: order.customer_phone,
          status: 'sent',
          timestamp: new Date()
        });
      } else {
        console.log(`❌ IMMEDIATE notification failed for order: ${order.order_id} - ${result.error || 'Unknown error'}`);
      }

      return result;

    } catch (error) {
      console.error(`❌ Error sending immediate notification:`, error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Check existing order for shipped/delivered notifications
   */
  async checkExistingOrderNotifications(order) {
    try {
      // Check if order is shipped and needs notification
      if (order.is_shipped && order.awb_code) {
        // Check if shipped notification already sent
        const db = require('../config/database').getDb();
        const existingNotification = await db.collection('notifications').findOne({
          order_id: String(order.order_id),
          notification_type: 'order_shipped',
          status: 'sent'
        });

        if (!existingNotification) {
          console.log(`📱 Sending SHIPPED notification for order: ${order.order_id}`);
          const result = await this.notificationService.sendOrderShippedNotification(order);
          if (result.success) {
            console.log(`✅ SHIPPED notification sent for order: ${order.order_id}`);
          }
        }
      }

      // Check if order is delivered and needs notification
      if (order.is_delivered) {
        // Check if delivered notification already sent
        const db = require('../config/database').getDb();
        const existingNotification = await db.collection('notifications').findOne({
          order_id: String(order.order_id),
          notification_type: 'order_delivered',
          status: 'sent'
        });

        if (!existingNotification) {
          console.log(`📱 Sending DELIVERED notification for order: ${order.order_id}`);
          const result = await this.notificationService.sendOrderDeliveredNotification(order);
          if (result.success) {
            console.log(`✅ DELIVERED notification sent for order: ${order.order_id}`);
          }
        }
      }

    } catch (error) {
      console.error(`❌ Error checking existing order notifications:`, error.message);
    }
  }

  /**
   * Sync specific order
   */
  async syncOrder(orderId) {
    try {
      console.log(`🔍 Syncing specific order: ${orderId}`);
      
      const orderData = await ShiprocketClient.getOrderDetails(orderId);
      if (!orderData) {
        throw new Error(`Order ${orderId} not found in Shiprocket`);
      }

      const result = await this.processOrder(orderData);
      
      // Send notification if new order
      if (result.isNew) {
        await this.sendImmediateNotification(result.order);
      } else {
        await this.checkExistingOrderNotifications(result.order);
      }
      
      // Emit real-time update
      this.io.emit('order_synced', {
        type: 'single_sync',
        order: {
          order_id: orderData.id,
          customer_name: orderData.customer_name,
          customer_phone: orderData.customer_phone,
          status: orderData.status,
          total: orderData.total,
          is_new: result.isNew
        },
        timestamp: new Date()
      });

      console.log(`✅ Order ${orderId} synced successfully`);
      return result.order;

    } catch (error) {
      console.error(`❌ Error syncing order ${orderId}:`, error.message);
      throw error;
    }
  }

  /**
   * Process individual order (save to database)
   */
  async processOrder(orderData) {
    try {
      // Check if order exists
      const existingOrder = await databaseService.getOrder(orderData.id);
      const isNew = !existingOrder;

      // Save/update customer
      await databaseService.saveCustomer(orderData);

      // Save/update order
      const order = await databaseService.saveOrder(orderData);

      return {
        order,
        isNew,
        success: true
      };

    } catch (error) {
      console.error(`❌ Error processing order ${orderData.id}:`, error.message);
      throw error;
    }
  }

  /**
   * Process webhook from Shiprocket - REAL-TIME ORDER UPDATES
   */
  async processWebhook(webhookData) {
    try {
      console.log(`📦 Processing REAL-TIME webhook for order: ${webhookData.order_id}`);

      // Initialize notification service
      if (!this.notificationService) {
        const NotificationService = require('./notification-service');
        this.notificationService = new NotificationService(this.io);
      }

      // Save order status update
      await databaseService.saveOrderStatus(webhookData);

      // Update order in database
      const statusData = {
        status: webhookData.current_status,
        status_code: webhookData.current_status_id,
        awb_code: webhookData.awb,
        courier_name: webhookData.courier_name,
        shipped_date: webhookData.current_status === 'SHIPPED' ? webhookData.current_timestamp : null,
        delivered_date: webhookData.current_status === 'DELIVERED' ? webhookData.current_timestamp : null
      };

      const updatedOrder = await databaseService.updateOrderStatus(webhookData.order_id, statusData);
      
      if (updatedOrder) {
        // Update customer order status
        await databaseService.updateCustomerOrderStatus(
          updatedOrder.customer_phone,
          webhookData.order_id,
          statusData
        );

        // Send immediate notification based on status
        await this.sendWebhookNotification(updatedOrder, webhookData.current_status);

        // Emit real-time update
        this.io.emit('order_status_updated', {
          type: 'webhook_update',
          order: {
            order_id: webhookData.order_id,
            status: webhookData.current_status,
            awb_code: webhookData.awb,
            courier_name: webhookData.courier_name
          },
          timestamp: new Date()
        });

        console.log(`✅ REAL-TIME webhook processed for order: ${webhookData.order_id}`);
        return true;
      }

      return false;

    } catch (error) {
      console.error(`❌ Error processing webhook:`, error.message);
      throw error;
    }
  }

  /**
   * Send notification based on webhook status
   */
  async sendWebhookNotification(order, status) {
    try {
      const statusUpper = status.toUpperCase();

      // Send shipped notification
      if (statusUpper === 'SHIPPED' || statusUpper === 'IN TRANSIT') {
        if (order.awb_code) {
          console.log(`📱 Sending SHIPPED notification for order: ${order.order_id}`);
          const result = await this.notificationService.sendOrderShippedNotification(order);
          if (result.success) {
            console.log(`✅ SHIPPED notification sent for order: ${order.order_id}`);
          }
        }
      }

      // Send delivered notification
      if (statusUpper === 'DELIVERED') {
        console.log(`📱 Sending DELIVERED notification for order: ${order.order_id}`);
        const result = await this.notificationService.sendOrderDeliveredNotification(order);
        if (result.success) {
          console.log(`✅ DELIVERED notification sent for order: ${order.order_id}`);
        }
      }

    } catch (error) {
      console.error(`❌ Error sending webhook notification:`, error.message);
    }
  }

  /**
   * Get sync status
   */
  getSyncStatus() {
    return {
      isRunning: this.isRunning,
      lastSyncTime: this.lastSyncTime,
      autoSyncEnabled: !!this.autoSyncInterval,
      stats: this.syncStats
    };
  }

  /**
   * Reset sync stats
   */
  resetStats() {
    this.syncStats = {
      totalSynced: 0,
      newOrders: 0,
      updatedOrders: 0,
      errors: 0,
      lastError: null
    };
  }
}

module.exports = ShiprocketSyncService;