/**
 * axios 实例：统一 baseURL、超时、错误归一化。
 * 弹窗类请求通过 config.signal 透传 AbortSignal，切换点位时可主动取消旧请求。
 */
import axios from 'axios'

const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || '/api',
  timeout: 10000
})

http.interceptors.response.use(
  (res) => res.data,
  (error) => {
    if (axios.isCancel(error)) return Promise.reject(error) // 主动取消，交给调用方静默处理
    const message = error.response?.data?.message || error.message || '网络异常'
    return Promise.reject(new Error(message))
  }
)

export default http
