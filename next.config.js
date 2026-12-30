/** @type {import('next').NextConfig} */
const nextConfig = {
  // Let Node load ExcelJS; bundling unzipper also pulls in its optional S3 reader.
  serverExternalPackages: ['exceljs'],
  // 生成浏览器可用的 source map，方便线上或预览环境打断点调试
  productionBrowserSourceMaps: true,
  webpack: (config, { dev, isServer }) => {
    if (!dev && !isServer) {
      config.devtool = 'source-map'
    }
    if (isServer) {
      config.externals = config.externals || []
      config.externals.push('puppeteer')
    }
    return config
  },
}

module.exports = nextConfig
