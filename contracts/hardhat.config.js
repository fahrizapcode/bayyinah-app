require('@nomicfoundation/hardhat-toolbox')
require('dotenv').config()

const accounts = process.env.DEPLOYER_PRIVATE_KEY ? [process.env.DEPLOYER_PRIVATE_KEY] : []

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: '0.8.24',
    settings: { optimizer: { enabled: true, runs: 200 } },
  },
  networks: {
    baseSepolia: {
      url: process.env.BASE_SEPOLIA_RPC_URL || 'https://sepolia.base.org',
      chainId: 84532,
      accounts,
    },
    base: {
      url: process.env.BASE_RPC_URL || 'https://mainnet.base.org',
      chainId: 8453,
      accounts,
    },
    // Jaringan lama, tetap tersedia bila perlu kembali ke Arbitrum
    arbitrumSepolia: {
      url: process.env.ARBITRUM_SEPOLIA_RPC_URL || 'https://sepolia-rollup.arbitrum.io/rpc',
      chainId: 421614,
      accounts,
    },
    arbitrumOne: {
      url: process.env.ARBITRUM_ONE_RPC_URL || 'https://arb1.arbitrum.io/rpc',
      chainId: 42161,
      accounts,
    },
  },
  // Satu API key Etherscan (API V2) berlaku untuk Basescan, Arbiscan, dan explorer Etherscan lain
  etherscan: {
    apiKey: process.env.ETHERSCAN_API_KEY || process.env.ARBISCAN_API_KEY || '',
  },
}
