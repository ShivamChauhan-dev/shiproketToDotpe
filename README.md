# Shiprocket to DotPe Integration

This application integrates Shiprocket with DotPe to automatically send WhatsApp notifications for order status updates. It receives webhooks from Shiprocket when an order status changes (shipped, in transit, delivered) and sends appropriate WhatsApp notifications to customers using DotPe's API.

## Features

- Receives webhooks from Shiprocket for order status updates
- Sends WhatsApp notifications via DotPe for order placed, shipped, and delivered events
- Real-time order status updates via Socket.IO
- Web interface to view order status updates in real-time
- Test endpoints to manually trigger notifications

## Prerequisites

- Node.js (v14 or higher)
- Shiprocket account with API access
- DotPe account with WhatsApp Business API access
- WhatsApp templates approved for order placed, shipped, and delivered notifications

## Setup

1. Clone the repository
2. Install dependencies:
   ```
   npm install
   ```
3. Configure environment variables in `.env` file:
   ```
   # DotPe Configuration
   DOTPE_BASE_URL=https://api.dotpe.in
   DOTPE_API_KEY=your-dotpe-api-key
   DOTPE_WABA_NUMBER=your-whatsapp-business-number
   DOTPE_MERCHANT_ID=your-merchant-id
   
   # Template IDs
   TPL_ID_CREATED=order_placed_new
   TPL_ID_SHIPPED=order_shipped_new
   TPL_ID_DELIVERED=order_delivered
   
   # Shiprocket Configuration
   SHIPROCKET_BASE_URL=https://apiv2.shiprocket.in/v1/external
   SHIPROCKET_EMAIL=your-shiprocket-email
   SHIPROCKET_PASSWORD=your-shiprocket-password
   SHIPROCKET_WEBHOOK_SECRET=your-webhook-secret-if-any
   ```

4. Start the server:
   ```
   npm start
   ```

## Shiprocket Webhook Setup

1. Log in to your Shiprocket account
2. Go to Settings > API > Webhooks
3. Add the webhook URL: `https://your-domain.com/shiprocket/webhook`
4. Enable the toggle
5. Add a security token (optional but recommended)

## API Endpoints

### Shiprocket Webhook

```
POST /shiprocket/webhook
```

This endpoint receives webhooks from Shiprocket when an order status changes. It processes the webhook payload and sends appropriate WhatsApp notifications via DotPe.

### Test Endpoints

```
POST /test/order-placed
```

Test the order placed notification. Example payload:

```json
{
  "phone": "9999999999",
  "customer": {
    "name": "Customer Name"
  },
  "orderNumber": "ORD123456",
  "products": ["Product 1", "Product 2"],
  "amount": "1000",
  "paymentMode": "Online"
}
```

```
POST /test/order-shipped
```

Test the order shipped notification. Example payload:

```json
{
  "phone": "9999999999",
  "customer": {
    "name": "Customer Name"
  },
  "orderNumber": "ORD123456",
  "shipment": {
    "awb": "AWB123456",
    "courierName": "Delhivery",
    "estimatedDeliveryDate": "2023-05-25"
  }
}
```

```
POST /test/order-delivered
```

Test the order delivered notification. Example payload:

```json
{
  "phone": "9999999999",
  "customer": {
    "name": "Customer Name"
  },
  "orderNumber": "ORD123456",
  "productName": "Product Name",
  "reviewUrl": "https://example.com/review/ORD123456"
}
```

### Other Endpoints

```
GET /health
```

Health check endpoint to verify the service is running.

```
GET /
```

Root endpoint that lists all available endpoints.

## Real-time Updates

The application uses Socket.IO to provide real-time updates for order status changes. You can view these updates by opening the web interface at `http://localhost:3000` (or your deployed domain).

## Authentication

### Shiprocket Authentication

The application automatically handles authentication with Shiprocket using the provided email and password. It obtains a token that is valid for 10 days and refreshes it when needed.

### DotPe Authentication

DotPe API calls are authenticated using the API key provided in the `.env` file.

## Webhook Security

If you've configured a webhook secret in Shiprocket, add it to the `.env` file as `SHIPROCKET_WEBHOOK_SECRET`. The application will verify the signature of incoming webhooks to ensure they are legitimate.

## License

MIT