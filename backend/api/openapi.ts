export const OPENAPI_SPEC = {
  openapi: '3.0.3',
  info: {
    title: 'STREET RACING REST API',
    version: '1.0.0',
    description:
      'Production-oriented versioned REST API for Street Racing (Android & Web). Protected endpoints verify Firebase ID Tokens via Firebase Admin Auth.',
  },
  servers: [{ url: '/v1', description: 'Current server' }],
  components: {
    securitySchemes: {
      FirebaseBearer: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/health': { get: { summary: 'Health check', responses: { '200': { description: 'OK' } } } },
    '/config': { get: { summary: 'Remote game config', responses: { '200': { description: 'Config' } } } },
    '/vehicles': { get: { summary: 'Published vehicle catalog', responses: { '200': { description: 'Vehicle list' } } } },
    '/tracks': { get: { summary: 'Published tracks', responses: { '200': { description: 'Track list' } } } },
    '/leaderboard': { get: { summary: 'Paginated seasonal leaderboard', responses: { '200': { description: 'Leaderboard entries' } } } },
    '/me': { get: { summary: 'Current player profile', security: [{ FirebaseBearer: [] }], responses: { '200': { description: 'Profile' } } } },
    '/me/profile': { patch: { summary: 'Update player profile', security: [{ FirebaseBearer: [] }], responses: { '200': { description: 'Updated profile' } } } },
    '/garage': { get: { summary: 'Player garage vehicles', security: [{ FirebaseBearer: [] }], responses: { '200': { description: 'Owned vehicles' } } } },
    '/garage/select': { post: { summary: 'Select active vehicle', security: [{ FirebaseBearer: [] }], responses: { '200': { description: 'Selected' } } } },
    '/garage/upgrade': { post: { summary: 'Upgrade vehicle component', security: [{ FirebaseBearer: [] }], responses: { '200': { description: 'Upgraded' } } } },
    '/garage/buy': { post: { summary: 'Purchase vehicle', security: [{ FirebaseBearer: [] }], responses: { '200': { description: 'Purchased' } } } },
    '/garage/sell': { post: { summary: 'Sell owned vehicle (60% CR refund)', security: [{ FirebaseBearer: [] }], responses: { '200': { description: 'Sold' } } } },
    '/store/purchase': { post: { summary: 'Purchase store bundle or pass', security: [{ FirebaseBearer: [] }], responses: { '200': { description: 'Bundle activated' } } } },
    '/matchmaking/join': { post: { summary: 'Request public matchmaking ticket', security: [{ FirebaseBearer: [] }], responses: { '200': { description: 'Ticket' } } } },
    '/rooms': { post: { summary: 'Create multiplayer room', security: [{ FirebaseBearer: [] }], responses: { '200': { description: 'Room created' } } } },
    '/rooms/join': { post: { summary: 'Join multiplayer room by code', security: [{ FirebaseBearer: [] }], responses: { '200': { description: 'Room joined' } } } },
    '/rooms/leave': { post: { summary: 'Leave current multiplayer room', security: [{ FirebaseBearer: [] }], responses: { '200': { description: 'Left room' } } } },
    '/races/history': { get: { summary: 'Player race history', security: [{ FirebaseBearer: [] }], responses: { '200': { description: 'History list' } } } },
    '/rewards/claim': { post: { summary: 'Idempotent reward claim', security: [{ FirebaseBearer: [] }], responses: { '200': { description: 'Reward credited' } } } },
    '/ads/prepare': { post: { summary: 'Create server-verified ad session', security: [{ FirebaseBearer: [] }], responses: { '200': { description: 'Session nonce' } } } },
  },
};
