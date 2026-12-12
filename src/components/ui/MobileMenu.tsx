'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import CategoriasDropdown from '@/components/template/header/CategoriasDropdown';
import MarcasTodas from '@/components/template/header/MarcasTodas';
import { ThemeToggle } from '@/components/theme/ThemeToggle';

export default function MobileMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen]);

  return (
    <>
      <button 
        type="button"
        aria-label={isOpen ? "Fechar menu" : "Abrir menu"}
        aria-expanded={isOpen}
        className="z-[60] rounded-md p-2 hover:bg-gray-100 xl:hidden"
        onClick={() => setIsOpen(!isOpen)}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
          className="w-6 h-6"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
          />
        </svg>
      </button>
      
      {/* Menu Mobile */}
      {isOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden xl:hidden">
          <button
            type="button"
            aria-label="Fechar menu"
            className="absolute inset-0 bg-black/50"
            onClick={() => setIsOpen(false)}
          />
          
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-menu-title"
            className="absolute inset-y-0 left-0 z-50 h-dvh w-[min(85vw,24rem)] animate-slideIn overflow-y-auto overscroll-contain bg-card text-card-foreground shadow-lg"
          >
            <div className="flex items-center justify-between border-b border-border p-4">
              <span id="mobile-menu-title" className="font-bold text-lg">Menu</span>
              <button 
                type="button"
                className="rounded-md p-2 hover:bg-accent"
                onClick={() => setIsOpen(false)}
                aria-label="Fechar menu"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="flex items-center justify-between border-b border-border p-4">
              <span className="text-sm font-medium">Tema da loja</span>
              <ThemeToggle label="Tema da loja" />
            </div>
            
            <nav aria-label="Navegação da loja" className="space-y-3 p-4">
              <Link
                href="/"
                onClick={() => setIsOpen(false)}
                className="flex min-h-11 w-full items-center rounded-lg border border-gray-200 px-4 py-3 text-sm font-medium text-gray-700 hover:border-amber-300 hover:bg-gray-50 hover:text-amber-600"
              >
                Home
              </Link>
              <CategoriasDropdown
                mobile
                onNavigate={() => setIsOpen(false)}
              />
              <MarcasTodas mobile onNavigate={() => setIsOpen(false)} />
            </nav>

            <nav aria-label="Links da conta" className="space-y-1 border-t border-border p-4">
              <Link
                href="/desenvolvimento"
                onClick={() => setIsOpen(false)}
                className="block rounded-md px-3 py-3 text-sm hover:bg-accent"
              >
                Cartão Presente
              </Link>
              <Link
                href="/minha-conta/pedidos"
                onClick={() => setIsOpen(false)}
                className="block rounded-md px-3 py-3 text-sm hover:bg-accent"
              >
                Meus Pedidos
              </Link>
              <Link
                href="/minha-conta"
                onClick={() => setIsOpen(false)}
                className="block rounded-md px-3 py-3 text-sm hover:bg-accent"
              >
                Área do Cliente
              </Link>
            </nav>
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes slideIn {
          from {
            margin-left: -100vw;
          }
          to {
            margin-left: 0;
          }
        }
        .animate-slideIn {
          animation: slideIn 0.3s ease-out forwards;
        }
      `}</style>
    </>
  );
}