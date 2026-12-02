import { createRouter, createWebHistory } from 'vue-router'
import { getToken } from '@/api/http'
import DefaultLayout from '@/layouts/DefaultLayout.vue'

/**
 * 路由约定
 * - meta.tab：对应底部 TabBar 的高亮项；有值才显示 TabBar
 * - meta.requiresAuth：需要登录（守卫只判断有没有 token，不解析 JWT —— 朱的口径）
 * - meta.guestOnly：已登录时不允许再进（登录、注册页）
 */
const routes = [
  {
    path: '/',
    component: DefaultLayout,
    children: [
      {
        path: '',
        name: 'home',
        component: () => import('@/views/HomeView.vue'),
        meta: { title: '首页', tab: 'home' }
      },
      {
        path: 'category',
        name: 'category',
        component: () => import('@/views/CategoryView.vue'),
        meta: { title: '分类', tab: 'category' }
      },
      {
        path: 'search',
        name: 'search',
        component: () => import('@/views/SearchView.vue'),
        meta: { title: '搜索' }
      },
      {
        path: 'product/:id',
        name: 'product-detail',
        component: () => import('@/views/ProductDetailView.vue'),
        meta: { title: '商品详情' }
      },
      {
        path: 'cart',
        name: 'cart',
        component: () => import('@/views/CartView.vue'),
        meta: { title: '购物车', tab: 'cart', requiresAuth: true }
      },
      {
        path: 'checkout',
        name: 'checkout',
        component: () => import('@/views/CheckoutView.vue'),
        meta: { title: '结算', requiresAuth: true }
      },
      {
        path: 'orders',
        name: 'orders',
        component: () => import('@/views/OrderListView.vue'),
        meta: { title: '我的订单', requiresAuth: true }
      },
      {
        path: 'orders/:id',
        name: 'order-detail',
        component: () => import('@/views/OrderDetailView.vue'),
        meta: { title: '订单详情', requiresAuth: true }
      },
      {
        path: 'aftersale',
        name: 'aftersale',
        component: () => import('@/views/AfterSaleView.vue'),
        meta: { title: '售后', requiresAuth: true }
      },
      {
        path: 'messages',
        name: 'messages',
        component: () => import('@/views/MessageView.vue'),
        meta: { title: '消息', tab: 'messages', requiresAuth: true }
      },
      {
        path: 'profile',
        name: 'profile',
        component: () => import('@/views/ProfileView.vue'),
        meta: { title: '我的', tab: 'profile', requiresAuth: true }
      },
      {
        path: 'address',
        name: 'address',
        component: () => import('@/views/AddressView.vue'),
        meta: { title: '收货地址', requiresAuth: true }
      },
      {
        path: 'assistant',
        name: 'assistant',
        component: () => import('@/views/AssistantView.vue'),
        meta: { title: 'AI 助手', requiresAuth: true }
      }
    ]
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/LoginView.vue'),
    meta: { title: '登录', guestOnly: true }
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('@/views/RegisterView.vue'),
    meta: { title: '注册', guestOnly: true }
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/'
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 })
})

const APP_NAME = '智能化校园购物系统'

router.beforeEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · ${APP_NAME}` : APP_NAME

  // 只判断有没有 token，是否过期交给后端 40101 判定
  if (to.meta.requiresAuth && !getToken()) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }

  if (to.meta.guestOnly && getToken()) {
    return { path: '/' }
  }

  return true
})

export default router
