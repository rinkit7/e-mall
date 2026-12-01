import { createRouter, createWebHistory } from 'vue-router'
import AdminLayout from '@/layout/AdminLayout.vue'
import { useAdminStore } from '@/stores/admin'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/login/Index.vue'),
    meta: { title: '后台登录' },
  },
  {
    path: '/',
    component: AdminLayout,
    redirect: '/dashboard',
    meta: { requiresAuth: true },
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/dashboard/Index.vue'),
        meta: { title: '数据看板', icon: 'DataLine' },
      },
      {
        path: 'users',
        name: 'Users',
        component: () => import('@/views/user/Index.vue'),
        meta: { title: '用户管理', icon: 'User' },
      },
      {
        path: 'product/category',
        name: 'ProductCategory',
        component: () => import('@/views/product/Category.vue'),
        meta: { title: '商品分类', icon: 'Files' },
      },
      {
        path: 'product/list',
        name: 'ProductList',
        component: () => import('@/views/product/List.vue'),
        meta: { title: '商品管理', icon: 'Goods' },
      },
      {
        path: 'product/stock',
        name: 'ProductStock',
        component: () => import('@/views/product/Stock.vue'),
        meta: { title: '库存管理', icon: 'Box' },
      },
      {
        path: 'order/list',
        name: 'OrderList',
        component: () => import('@/views/order/Index.vue'),
        meta: { title: '订单管理', icon: 'List', pending: true },
      },
      {
        path: 'order/after-sale',
        name: 'AfterSale',
        component: () => import('@/views/order/AfterSale.vue'),
        meta: { title: '售后管理', icon: 'RefreshLeft', pending: true },
      },
      {
        path: 'coupon',
        name: 'Coupon',
        component: () => import('@/views/coupon/Index.vue'),
        meta: { title: '优惠券管理', icon: 'Ticket', pending: true },
      },
      {
        path: 'message',
        name: 'Message',
        component: () => import('@/views/message/Index.vue'),
        meta: { title: '消息管理', icon: 'Bell', pending: true },
      },
      {
        path: 'config',
        name: 'Config',
        component: () => import('@/views/config/Index.vue'),
        meta: { title: '系统配置', icon: 'Setting' },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/dashboard',
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach((to) => {
  const { token } = useAdminStore()
  const needsAuth = to.matched.some((record) => record.meta.requiresAuth)
  if (needsAuth && !token) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
  if (to.path === '/login' && token) {
    return '/dashboard'
  }
  return true
})

router.afterEach((to) => {
  document.title = to.meta?.title ? `${to.meta.title} - 校园购物运营后台` : '校园购物系统 · 运营后台'
})

export default router
