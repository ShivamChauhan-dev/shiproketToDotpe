/**
 * Notification Model
 * Tracks all WhatsApp notifications sent to customers via DotPe
 */

class Notification {
  constructor(data) {
    this.notification_id = this.generateNotificationId();
    this.customer_phone = data.customer_phone;
    this.customer_name = data.customer_name;
    this.order_id = data.order_id;
    this.template_name = data.template_name; // order_placed, order_shipped, order_delivered
    this.template_id = data.template_id; // DotPe template ID
    this.notification_type = data.notification_type; // order_placed, order_shipped, order_delivered
    
    // Template parameters sent
    this.template_params = {
      customer_name: data.customer_name,
      order_id: data.order_id,
      param3: data.param3 || '', // products/awb/product_name
      param4: data.param4 || ''  // amount/courier/review_url
    };
    
    // Notification status
    this.status = 'pending'; // pending, sent, failed
    this.sent_at = null;
    this.failed_at = null;
    this.error_message = null;
    
    // DotPe response
    this.dotpe_response = null;
    this.dotpe_status = null;
    this.client_ref_id = data.client_ref_id || `${data.notification_type}_${data.order_id}_${Date.now()}`;
    
    // Retry information
    this.retry_count = 0;
    this.max_retries = 3;
    this.next_retry_at = null;
    
    // Timestamps
    this.created_at = new Date();
    this.updated_at = new Date();
  }
  
  /**
   * Generate unique notification ID
   */
  generateNotificationId() {
    return `NOTIF_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
  
  /**
   * Mark notification as sent successfully
   */
  markAsSent(dotpeResponse) {
    this.status = 'sent';
    this.sent_at = new Date();
    this.dotpe_response = dotpeResponse;
    this.dotpe_status = dotpeResponse.status;
    this.updated_at = new Date();
  }
  
  /**
   * Mark notification as failed
   */
  markAsFailed(errorMessage, dotpeResponse = null) {
    this.status = 'failed';
    this.failed_at = new Date();
    this.error_message = errorMessage;
    this.dotpe_response = dotpeResponse;
    this.retry_count += 1;
    
    // Set next retry time (exponential backoff)
    if (this.retry_count < this.max_retries) {
      const retryDelayMinutes = Math.pow(2, this.retry_count) * 5; // 5, 10, 20 minutes
      this.next_retry_at = new Date(Date.now() + retryDelayMinutes * 60 * 1000);
    }
    
    this.updated_at = new Date();
  }
  
  /**
   * Check if notification can be retried
   */
  canRetry() {
    return this.status === 'failed' && 
           this.retry_count < this.max_retries && 
           this.next_retry_at && 
           new Date() >= this.next_retry_at;
  }
  
  /**
   * Get notification summary
   */
  getSummary() {
    return {
      notification_id: this.notification_id,
      customer_phone: this.customer_phone,
      customer_name: this.customer_name,
      order_id: this.order_id,
      notification_type: this.notification_type,
      template_name: this.template_name,
      status: this.status,
      sent_at: this.sent_at,
      failed_at: this.failed_at,
      retry_count: this.retry_count,
      created_at: this.created_at
    };
  }
}

module.exports = Notification;