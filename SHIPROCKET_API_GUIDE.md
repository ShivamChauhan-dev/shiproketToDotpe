# Shiprocket API Guide

## Authentication

Shiprocket API uses token-based authentication. To obtain a token:

1. Create an API user in your Shiprocket account:
   - Go to Settings → API → Add New API User
   - Use a unique email address

2. Generate an auth token using the Authentication API:
   - Endpoint: `https://apiv2.shiprocket.in/v1/external/auth/login`
   - Method: POST
   - Headers: `Content-Type: application/json`
   - Body:
     ```json
     {
       "email": "your-api-email@example.com",
       "password": "your-api-password"
     }
     ```

3. The response will contain a token that is valid for 10 days:
   ```json
   {
     "token": "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9..."
   }
   ```

4. Include this token in all subsequent API requests:
   ```
   Authorization: Bearer eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9...
   ```

## Webhook Setup

To receive real-time order status updates:

1. Go to Settings > API > Webhooks in your Shiprocket dashboard
2. Configure the webhook URL: `https://your-domain.com/shiprocket/webhook`
3. Optionally set up a webhook secret for security

## Webhook Payload

Shiprocket sends webhook notifications with the following structure:

```json
{
  "awb": "19041424751540",
  "courier_name": "Delhivery Surface",
  "current_status": "SHIPPED",
  "current_status_id": 6,
  "shipment_status": "SHIPPED",
  "shipment_status_id": 6,
  "current_timestamp": "2023-10-25T10:30:00Z",
  "order_id": "ORDER123",
  "sr_order_id": 348456385,
  "scans": [
    {
      "date": "2023-10-25T10:30:00Z",
      "status": "X-PIOM",
      "activity": "Shipment Picked Up",
      "location": "Delhi",
      "sr-status": "6",
      "sr-status-label": "SHIPPED"
    }
  ]
}
```

## Common Status Codes

Shiprocket uses the following status codes in webhooks:

| Status ID | Status Label | Description |
|-----------|--------------|-------------|
| 6         | SHIPPED      | Order has been picked up and is on its way |
| 7         | DELIVERED    | Order has been delivered to the customer |
| 18        | IN TRANSIT   | Order is in transit between locations |

## Testing Webhooks

You can use the included test script to simulate webhook events:

```bash
# Run with npm script
npm run test:shipped    # Simulate a shipped order
npm run test:transit    # Simulate an in-transit order
npm run test:delivered  # Simulate a delivered order

# Or directly with node
node test/simulate-webhook.js shipped
node test/simulate-webhook.js inTransit
node test/simulate-webhook.js delivered
```

## Security

For production environments, it's recommended to:

1. Set up a webhook secret in Shiprocket
2. Configure the same secret in your `.env` file as `SHIPROCKET_WEBHOOK_SECRET`
3. Verify the signature in incoming webhook requests

## Additional Resources

- [Shiprocket API Documentation](https://apidocs.shiprocket.in/)
- [Shiprocket Developer Hub](https://www.shiprocket.in/shipment-tracking-api/)