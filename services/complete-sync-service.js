/**
 * Complete Sync Service
 * Handles fetching ALL orders from Shiprocket using pagination
 * and storing them in database with latest orders on top
 */

const ShiprocketClient = require('../utils/shiprocket-client');
const databaseService = require('./database-service');

class CompleteSyncService {
  constructor(io) {
    this.io = io;
    this.isRunning = false;
    this.syncStats = {
      totalPages: 0,
      currentPage: 0,
      totalOrders: 0,
      newOrders: 0,
      updatedOrders: 0,
      errors: 0,
      startTime: null,
      endTime: null
    };
  }

  /**
   * Sync ALL orders from Shiprocket using pagination
   */
  async syncAllOrdersWithPagination() {
    if (this.isRunning) {
      console.log('⚠️ Complete sync already running, skipping...');
      return;
    }

    console.log('🚀 Starting COMPLETE orders sync with pagination...');
    this.isRunning = true;
    this.syncStats.startTime = new Date();

    try {
      // Emit sync start event
      this.io.emit('complete_sync_status', {
        type: 'sync_started',
        message: 'Starting complete orders sync with pagination',
        timestamp: new Date()
      });

      let totalProcessed = 0;
      let newOrders = 0;
      let updatedOrders = 0;
      let errors = 0;
      let currentPage = 1;
      let totalPages = 1;
      let hasMorePages = true;

      // First, get the first page to know total pages
      console.log('📊 Getting pagination info...');
      const firstPageData = await ShiprocketClient.getOrders(1, 50); // Use 50 per page for efficiency
      
      if (!firstPageData.data) {
        throw new Error('No data received from Shiprocket API');
      }

      // Extract pagination info
      if (firstPageData.meta && firstPageData.meta.pagination) {
        totalPages = firstPageData.meta.pagination.total_pages;
        this.syncStats.totalPages = totalPages;
        console.log(`📊 Total pages to sync: ${totalPages}`);
        console.log(`📊 Total orders available: ${firstPageData.meta.pagination.total}`);
      } else {
        console.log('⚠️ No pagination info found, will sync until no more data');
      }

      // Process all pages
      while (hasMorePages && currentPage <= totalPages) {
        try {
          console.log(`📄 Syncing page ${currentPage}/${totalPages}...`);
          this.syncStats.currentPage = currentPage;
          
          // Get orders for current page
          const ordersData = currentPage === 1 ? firstPageData : await ShiprocketClient.getOrders(currentPage, 50);
          
          if (!ordersData.data || ordersData.data.length === 0) {
            console.log(`📄 No orders on page ${currentPage}, stopping sync`);
            hasMorePages = false;
            break;
          }

          // Process each order on this page
          for (const orderData of ordersData.data) {
            try {
              const result = await this.processOrder(orderData);
              
              if (result.isNew) {
                newOrders++;
              } else {
                updatedOrders++;
              }
              
              totalProcessed++;

              // Emit real-time update every 10 orders
              if (totalProcessed % 10 === 0) {
                this.io.emit('complete_sync_progress', {
                  type: 'progress_update',
                  progress: {
                    currentPage,
                    totalPages,
                    totalProcessed,
                    newOrders,
                    updatedOrders,
                    errors,
                    percentage: Math.round((currentPage / totalPages) * 100)
                  },
                  timestamp: new Date()
                });
              }

              // Small delay to prevent overwhelming the database
              await new Promise(resolve => setTimeout(resolve, 50));

            } catch (orderError) {
              console.error(`❌ Error processing order ${orderData.id}:`, orderError.message);
              errors++;
            }
          }

          // Emit page completion
          this.io.emit('complete_sync_status', {
            type: 'page_completed',
            message: `Page ${currentPage}/${totalPages} completed`,
            progress: {
              currentPage,
              totalPages,
              totalProcessed,
              newOrders,
              updatedOrders,
              errors,
              percentage: Math.round((currentPage / totalPages) * 100)
            },
            timestamp: new Date()
          });

          console.log(`✅ Page ${currentPage} completed: ${ordersData.data.length} orders processed`);

          // Move to next page
          currentPage++;

          // Check if we have more pages based on API response
          if (ordersData.meta && ordersData.meta.pagination) {
            hasMorePages = currentPage <= ordersData.meta.pagination.total_pages;
          } else {
            // If no pagination info, check if we got less than requested
            hasMorePages = ordersData.data.length === 50;
          }

          // Delay between pages to be respectful to the API
          await new Promise(resolve => setTimeout(resolve, 2000));

        } catch (pageError) {
          console.error(`❌ Error syncing page ${currentPage}:`, pageError.message);
          errors++;
          currentPage++;
          
          // Continue to next page even if current page failed
          if (currentPage > totalPages + 5) { // Safety check
            hasMorePages = false;
          }
        }
      }

      // Update final stats
      this.syncStats.totalOrders = totalProcessed;
      this.syncStats.newOrders = newOrders;
      this.syncStats.updatedOrders = updatedOrders;
      this.syncStats.errors = errors;
      this.syncStats.endTime = new Date();

      const duration = Math.round((this.syncStats.endTime - this.syncStats.startTime) / 1000);

      console.log(`🎉 COMPLETE sync finished!`);
      console.log(`📊 Total pages processed: ${currentPage - 1}/${totalPages}`);
      console.log(`📦 Total orders processed: ${totalProcessed}`);
      console.log(`🆕 New orders: ${newOrders}`);
      console.log(`🔄 Updated orders: ${updatedOrders}`);
      console.log(`❌ Errors: ${errors}`);
      console.log(`⏱️ Duration: ${duration} seconds`);

      // Emit completion event
      this.io.emit('complete_sync_status', {
        type: 'sync_completed',
        message: 'Complete orders sync finished',
        stats: {
          totalPages: currentPage - 1,
          totalOrders: totalProcessed,
          newOrders,
          updatedOrders,
          errors,
          duration
        },
        timestamp: new Date()
      });

      return {
        success: true,
        totalPages: currentPage - 1,
        totalOrders: totalProcessed,
        newOrders,
        updatedOrders,
        errors,
        duration
      };

    } catch (error) {
      console.error('❌ Complete sync failed:', error.message);
      
      this.io.emit('complete_sync_status', {
        type: 'sync_error',
        message: 'Complete orders sync failed',
        error: error.message,
        timestamp: new Date()
      });

      throw error;
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Sync recent orders only (for regular updates)
   */
  async syncRecentOrders(pages = 3) {
    if (this.isRunning) {
      console.log('⚠️ Sync already running, skipping recent sync...');
      return;
    }

    console.log(`🔄 Starting recent orders sync (${pages} pages)...`);
    this.isRunning = true;

    try {
      let totalProcessed = 0;
      let newOrders = 0;
      let updatedOrders = 0;
      let errors = 0;

      for (let page = 1; page <= pages; page++) {
        try {
          console.log(`📄 Syncing recent page ${page}...`);
          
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
              } else {
                updatedOrders++;
              }
              
              totalProcessed++;

              // Emit real-time update
              this.io.emit('recent_sync_update', {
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

              await new Promise(resolve => setTimeout(resolve, 100));

            } catch (orderError) {
              console.error(`❌ Error processing order ${orderData.id}:`, orderError.message);
              errors++;
            }
          }

          await new Promise(resolve => setTimeout(resolve, 1000));

        } catch (pageError) {
          console.error(`❌ Error syncing recent page ${page}:`, pageError.message);
          errors++;
        }
      }

      console.log(`✅ Recent sync completed: ${newOrders} new, ${updatedOrders} updated, ${errors} errors`);

      return {
        success: true,
        totalProcessed,
        newOrders,
        updatedOrders,
        errors
      };

    } catch (error) {
      console.error('❌ Recent sync failed:', error.message);
      throw error;
    } finally {
      this.isRunning = false;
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
   * Get sync status
   */
  getSyncStatus() {
    return {
      isRunning: this.isRunning,
      stats: this.syncStats
    };
  }

  /**
   * Get database statistics with latest orders on top
   */
  async getDatabaseStats() {
    try {
      const stats = await databaseService.getOrderStats();
      
      // Get latest orders (top 10)
      const latestOrders = await databaseService.getAllOrders(1, 10);
      
      return {
        ...stats,
        latest_orders: latestOrders.orders,
        sync_stats: this.syncStats
      };
    } catch (error) {
      console.error('❌ Error getting database stats:', error.message);
      throw error;
    }
  }
}

module.exports = CompleteSyncService;