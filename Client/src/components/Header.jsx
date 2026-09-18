import React, { useState, useEffect } from 'react';
import { Menu, Wallet } from 'lucide-react';
import { web3Service } from '../services/web3Service';

export const Header = ({ user, onLogout, serverStatus, onOpenMobileMenu }) => {
  const [walletAddress, setWalletAddress] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [walletLoading, setWalletLoading] = useState(false);

  const isAdminRole = user?.role === 'INSTITUTION_ADMIN' || user?.role === 'PLATFORM_ADMIN';

  useEffect(() => {
    if (!isAdminRole || !web3Service.isMetaMaskInstalled()) return;

    // Check currently connected account without prompting
    web3Service.getConnectedAccount().then((acc) => setWalletAddress(acc));
    web3Service.getCurrentChainId().then((cid) => setChainId(cid));

    const handleAccountsChanged = (accounts) => {
      setWalletAddress(accounts && accounts.length > 0 ? accounts[0] : null);
    };

    const handleChainChanged = (hexChainId) => {
      setChainId(parseInt(hexChainId, 16));
    };

    if (window.ethereum) {
      window.ethereum.on?.('accountsChanged', handleAccountsChanged);
      window.ethereum.on?.('chainChanged', handleChainChanged);
    }

    return () => {
      if (window.ethereum) {
        window.ethereum.removeListener?.('accountsChanged', handleAccountsChanged);
        window.ethereum.removeListener?.('chainChanged', handleChainChanged);
      }
    };
  }, [user]);

  const handleConnectWallet = async () => {
    setWalletLoading(true);
    try {
      const res = await web3Service.connectWallet();
      setWalletAddress(res.address);
      setChainId(res.chainId);
    } catch (err) {
      alert(err.message);
    } finally {
      setWalletLoading(false);
    }
  };

  const getRoleLabel = (role) => {
    switch (role) {
      case 'PLATFORM_ADMIN':
        return 'Platform Admin';
      case 'INSTITUTION_ADMIN':
        return 'Registrar / Admin';
      case 'DEPARTMENT_OFFICER':
        return 'Dept Officer';
      case 'STUDENT':
        return 'Student';
      default:
        return role;
    }
  };

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Left: Mobile Menu Trigger + Brand */}
        <div className="flex items-center gap-3 min-w-0">
          {/* Mobile hamburger button */}
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded hover:bg-slate-100 text-slate-700 transition-colors"
            title="Open Navigation Menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/Logo.png"
              alt="CertiChain Logo"
              className="w-7 h-7 object-contain shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-lg sm:text-xl font-bold tracking-tight text-[#0B192C] truncate">
                  CertiChain
                </span>
                <span className="hidden sm:inline-block text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
                  Academic Registry
                </span>
              </div>
              <p className="text-[10px] text-slate-500 leading-tight hidden md:block truncate">
                National Institute of Technology • Blockchain Credential Verification
              </p>
            </div>
          </div>
        </div>

        {/* Right: Server Status + Wallet Status + User Identity & Actions */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Backend Status Pill (Hidden on mobile) */}
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-50 border border-slate-200 text-slate-600 text-xs">
            <span
              className={`w-2 h-2 rounded-full ${
                serverStatus?.status === 'ok' ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            <span className="font-mono-crypto text-[11px]">
              API: {serverStatus?.status === 'ok' ? 'Online' : 'Connecting'}
            </span>
          </div>

          {/* Administrative Wallet Pill */}
          {isAdminRole && (
            <div className="hidden md:flex items-center">
              {walletAddress ? (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-purple-50 border border-purple-200 text-purple-900 text-xs shadow-2xs">
                  <div className="w-2 h-2 rounded-full bg-purple-600 shrink-0" />
                  <span className="font-mono-crypto font-bold text-[11px]">
                    {walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}
                  </span>
                  <span className="text-[10px] px-1 py-0.2 rounded bg-purple-100 text-purple-800 font-semibold border border-purple-200">
                    {chainId === 31337 ? 'Hardhat 31337' : `Chain ${chainId || '?'}`}
                  </span>
                </div>
              ) : (
                <button
                  onClick={handleConnectWallet}
                  disabled={walletLoading}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                  title="Connect MetaMask Wallet for Blockchain Issuance"
                >
                  <Wallet className="w-3.5 h-3.5 text-slate-600" />
                  <span>Connect Wallet</span>
                </button>
              )}
            </div>
          )}

          {user && (
            <div className="flex items-center gap-2 sm:gap-3 border-l border-slate-200 pl-2 sm:pl-3">
              <div className="text-right hidden sm:block">
                <div className="text-xs font-bold text-[#0B192C] leading-snug truncate max-w-[160px]">
                  {user.fullName || user.email}
                </div>
                <div className="flex items-center justify-end gap-1 text-[10px] text-slate-500">
                  <span className="inline-block px-1.5 py-0.2 rounded font-bold bg-blue-50 text-blue-800 border border-blue-200">
                    {getRoleLabel(user.role)}
                  </span>
                </div>
              </div>

              {/* Mobile Role Badge */}
              <div className="sm:hidden text-right">
                <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                  {getRoleLabel(user.role)}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
