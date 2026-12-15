const { createAuthService } = require("../modules/auth/auth.service");
const { createConversationService } = require("../modules/conversations/conversation.service");
const { createMessageService } = require("../modules/messages/message.service");
const { createUserService } = require("../modules/users/user.service");
const { createStoreService } = require("../modules/stores/store.service");
const { createProductService } = require("../modules/products/product.service");
const { createInventoryService } = require("../modules/inventory/inventory.service");
const { createOrderService } = require("../modules/orders/order.service");
const { createInvoiceService } = require("../modules/invoices/invoice.service");
const { createReviewService } = require("../modules/reviews/review.service");
const { createCartService } = require("../modules/cart/cart.service");
const { createAddressService } = require("../modules/addresses/address.service");
const { createPaymentService } = require("../modules/payments/payment.service");

function createServices({ mongoEnabled, demoStore }) {
  const dependencies = { mongoEnabled, demoStore };
  const users = createUserService(dependencies);
  const auth = createAuthService({ ...dependencies, userService: users });
  const conversations = createConversationService(dependencies);
  const messages = createMessageService({ ...dependencies, conversationService: conversations });
  const stores = createStoreService(dependencies);
  const products = createProductService({ ...dependencies, storeService: stores });
  const inventory = createInventoryService({ ...dependencies, storeService: stores, productService: products });
  const invoices = createInvoiceService({ ...dependencies, storeService: stores });
  const addresses = createAddressService(dependencies);
  const cart = createCartService({ ...dependencies, storeService: stores, productService: products, inventoryService: inventory });
  const orders = createOrderService({ ...dependencies, storeService: stores, invoiceService: invoices, inventoryService: inventory, cartService: cart, addressService: addresses, conversationService: conversations, messageService: messages });
  const reviews = createReviewService({ ...dependencies, storeService: stores, orderService: orders });
  const payments = createPaymentService({ ...dependencies, orderService: orders, messageService: messages });
  return { auth, users, conversations, messages, stores, products, inventory, orders, invoices, reviews, cart, addresses, payments };
}

module.exports = { createServices };
