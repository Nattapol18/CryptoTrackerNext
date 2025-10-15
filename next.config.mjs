/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  basePath: '/repository-name', // เปลี่ยนเป็นชื่อ repo ของคุณ
  images: {
    unoptimized: true,
  },
}

module.exports = nextConfig

export default nextConfig;
