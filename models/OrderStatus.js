/**
 * Order Status Model
 * Stores order status history and tracking information
 */

class OrderStatus {
  constructor(statusData) {
    this.order_id = statusData.order_id;
    this.shipment_id = statusData.shipment_id || null;
    this.awb_code = statusData.awb_code || statusData.awb || null;
    
    // Status information
    this.current_status = statusData.current_status || statusData.status || '';
    this.current_status_id = statusData.current_status_id || statusData.status_id || null;
    this.shipment_status = statusData.shipment_status || '';
    this.shipment_status_id = statusData.shipment_status_id || null;
    
    // Courier information
    this.courier_name = statusData.courier_name || '';
    this.courier_company_id = statusData.courier_company_id || null;
    
    // Tracking details
    this.tracking_status = statusData.tracking_status || '';
    this.etd = statusData.etd ? new Date(statusData.etd) : null;
    this.current_timestamp = statusData.current_timestamp ? new Date(statusData.current_timestamp) : new Date();
    
    // Location and scan information
    this.scans = statusData.scans || [];
    this.latest_location = this.getLatestLocation();
    
    // Delivery information
    this.delivered_date = statusData.delivered_date ? new Date(statusData.delivered_date) : null;
    this.delivery_boy_contact = statusData.delivery_boy_contact || '';
    
    // Additional tracking info
    this.pickup_scheduled_date = statusData.pickup_scheduled_date ? new Date(statusData.pickup_scheduled_date) : null;
    this.pickup_token_number = statusData.pickup_token_number || '';
    this.cod_amount = parseFloat(statusData.cod_amount || 0);
    
    // Timestamps
    this.created_at = new Date();
    this.updated_at = new Date();
    
    // Webhook data (raw)
    this.webhook_data = statusData.webhook_data || {};
  }

  // Convert to database format
  toDatabase() {
    return {
      order_id: this.order_id,
      shipment_id: this.shipment_id,
      awb_code: this.awb_code,
      current_status: this.current_status,
      current_status_id: this.current_status_id,
      shipment_status: this.shipment_status,
      shipment_status_id: this.shipment_status_id,
      courier_name: this.courier_name,
      courier_company_id: this.courier_company_id,
      tracking_status: this.tracking_status,
      etd: this.etd,
      current_timestamp: this.current_timestamp,
      scans: this.scans,
      latest_location: this.latest_location,
      delivered_date: this.delivered_date,
      delivery_boy_contact: this.delivery_boy_contact,
      pickup_scheduled_date: this.pickup_scheduled_date,
      pickup_token_number: this.pickup_token_number,
      cod_amount: this.cod_amount,
      created_at: this.created_at,
      updated_at: this.updated_at,
      webhook_data: this.webhook_data
    };
  }

  // Get latest location from scans
  getLatestLocation() {
    if (!this.scans || this.scans.length === 0) return null;
    
    // Sort scans by date (newest first)
    const sortedScans = [...this.scans].sort((a, b) => {
      return new Date(b.date) - new Date(a.date);
    });
    
    const latestScan = sortedScans[0];
    return {
      location: latestScan.location || '',
      activity: latestScan.activity || '',
      date: latestScan.date ? new Date(latestScan.date) : null,
      status: latestScan.status || ''
    };
  }

  // Check if status indicates shipped
  isShipped() {
    const shippedStatuses = ['SHIPPED', 'IN TRANSIT', 'OUT FOR DELIVERY'];
    const shippedStatusIds = [6, 18, 17]; // Common shipped status IDs
    
    return shippedStatuses.includes(this.current_status?.toUpperCase()) ||
           shippedStatuses.includes(this.shipment_status?.toUpperCase()) ||
           shippedStatusIds.includes(this.current_status_id) ||
           shippedStatusIds.includes(this.shipment_status_id);
  }

  // Check if status indicates delivered
  isDelivered() {
    const deliveredStatuses = ['DELIVERED'];
    const deliveredStatusIds = [7]; // Common delivered status ID
    
    return deliveredStatuses.includes(this.current_status?.toUpperCase()) ||
           deliveredStatuses.includes(this.shipment_status?.toUpperCase()) ||
           deliveredStatusIds.includes(this.current_status_id) ||
           deliveredStatusIds.includes(this.shipment_status_id);
  }

  // Get formatted status for display
  getDisplayStatus() {
    const status = this.current_status || this.shipment_status || 'Unknown';
    return status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
  }

  // Create from webhook data
  static fromWebhook(webhookData) {
    return new OrderStatus({
      order_id: webhookData.order_id,
      shipment_id: webhookData.sr_order_id || webhookData.shipment_id,
      awb_code: webhookData.awb,
      current_status: webhookData.current_status,
      current_status_id: webhookData.current_status_id,
      shipment_status: webhookData.shipment_status,
      shipment_status_id: webhookData.shipment_status_id,
      courier_name: webhookData.courier_name,
      courier_company_id: webhookData.courier_company_id,
      tracking_status: webhookData.tracking_status,
      etd: webhookData.etd,
      current_timestamp: webhookData.current_timestamp,
      scans: webhookData.scans || [],
      delivered_date: webhookData.delivered_date,
      delivery_boy_contact: webhookData.delivery_boy_contact,
      pickup_scheduled_date: webhookData.pickup_scheduled_date,
      pickup_token_number: webhookData.pickup_token_number,
      cod_amount: webhookData.cod_amount,
      webhook_data: webhookData
    });
  }
}

module.exports = OrderStatus;