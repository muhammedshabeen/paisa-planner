/** @type {import('next').NextConfig} */
const nextConfig = {
  // Hide the dev-only "N" badge; it sits on top of the floating tab bar.
  devIndicators: false,
  // Let phones on the same Wi-Fi load the dev server through this computer's IP.
  allowedDevOrigins: ["192.168.22.154"],
};
export default nextConfig;
