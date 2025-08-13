/**
 * Shiprocket API Client
 * 
 * A utility module for interacting with the Shiprocket API
 */

const axios = require('axios');
const shiprocket = require('../config/shiprocket');

class ShiprocketClient {
  /**
   * Get order details from Shiprocket
   * @param {string} orderId - The order ID to retrieve
   * @returns {Promise<Object>} - The order details
   */
  static async getOrderDetails(orderId) {
    try {
      const token = await shiprocket.getAuthToken();
      
      console.log(`🔍 Fetching order details for: ${orderId}`);
      console.log(`🔗 URL: ${shiprocket.config.BASE_URL}/orders?search=${orderId}`);
      
      const response = await axios({
        method: 'GET',
        url: `${shiprocket.config.BASE_URL}/orders?search=${orderId}`,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      
      console.log(`✅ Order details response:`, response.data);
      
      if (response.data && response.data.data && response.data.data.length > 0) {
        return response.data.data[0];
      }
      
      return null;
    } catch (error) {
      console.error('❌ Error fetching order details from Shiprocket:', error.message);
      if (error.response) {
        console.error('❌ Response status:', error.response.status);
        console.error('❌ Response data:', error.response.data);
      }
      return null;
    }
  }
  
  /**
   * Get shipment details from Shiprocket
   * @param {string} awb - The AWB number to retrieve
   * @returns {Promise<Object>} - The shipment details
   */
  static async getShipmentByAWB(awb) {
    try {
      const token = await shiprocket.getAuthToken();
      
      console.log(`🔍 Fetching shipment details for AWB: ${awb}`);
      console.log(`🔗 URL: ${shiprocket.config.BASE_URL}/courier/track/awb/${awb}`);
      
      const response = await axios({
        method: 'GET',
        url: `${shiprocket.config.BASE_URL}/courier/track/awb/${awb}`,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.data && response.data.tracking_data) {
        return response.data.tracking_data;
      }
      
      return null;
    } catch (error) {
      console.error('❌ Error fetching shipment details from Shiprocket:', error.message);
      if (error.response) {
        console.error('❌ Response status:', error.response.status);
        console.error('❌ Response data:', error.response.data);
      }
      return null;
    }
  }
  
  /**
   * Get all orders from Shiprocket with pagination
   * @param {number} page - The page number
   * @param {number} perPage - Number of orders per page
   * @returns {Promise<Object>} - The orders list with pagination info
   */
  static async getOrders(page = 1, perPage = 20) {
    try {
      const token = await shiprocket.getAuthToken();
      
      console.log(`🔍 Fetching orders - Page: ${page}, Per Page: ${perPage}`);
      console.log(`🔗 URL: ${shiprocket.config.BASE_URL}/orders?page=${page}&per_page=${perPage}`);
      console.log(`🔑 Token: ${token ? token.substring(0, 20) + '...' : 'No token'}`);
      
      const response = await axios({
        method: 'GET',
        url: `${shiprocket.config.BASE_URL}/orders?page=${page}&per_page=${perPage}`,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      
      console.log(`✅ Orders response status: ${response.status}`);
      console.log(`✅ Orders count: ${response.data?.data?.length || 0}`);
      
      return response.data;
    } catch (error) {
      console.error('❌ Error fetching orders from Shiprocket:', error.message);
      if (error.response) {
        console.error('❌ Response status:', error.response.status);
        console.error('❌ Response data:', error.response.data);
      }
      return { data: [], meta: { pagination: { total: 0, count: 0, per_page: perPage, current_page: page, total_pages: 0 } } };
    }
  }

  /**
   * Test API connection and token
   */
  static async testConnection() {
    try {
      const token = await shiprocket.getAuthToken();
      
      console.log('🧪 Testing Shiprocket API connection...');
      console.log(`🔗 Base URL: ${shiprocket.config.BASE_URL}`);
      console.log(`🔑 Token: ${token ? token.substring(0, 20) + '...' : 'No token'}`);
      
      const response = await axios({
        method: 'GET',
        url: `${shiprocket.config.BASE_URL}/orders?page=1&per_page=1`,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      
      console.log('✅ Connection test successful!');
      console.log(`📊 Response status: ${response.status}`);
      console.log(`📦 Sample data available: ${response.data?.data?.length > 0 ? 'Yes' : 'No'}`);
      
      return {
        success: true,
        status: response.status,
        hasData: response.data?.data?.length > 0,
        totalOrders: response.data?.meta?.pagination?.total || 0
      };
      
    } catch (error) {
      console.error('❌ Connection test failed:', error.message);
      if (error.response) {
        console.error('❌ Response status:', error.response.status);
        console.error('❌ Response data:', error.response.data);
      }
      
      return {
        success: false,
        error: error.message,
        status: error.response?.status,
        data: error.response?.data
      };
    }
  }
}

module.exports = ShiprocketClient;