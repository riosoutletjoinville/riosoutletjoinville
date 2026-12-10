'use client';

import { useState, useEffect } from 'react';
import HeaderBottom from '../template/header/HeaderBottom';
import { ThemeToggle } from '@/components/theme/ThemeToggle';

export default function MobileMenu() {
  const [isOpen, setIsOpen] = useState(false);

  // Previne scroll do body quando o menu está aberto
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }

    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  return (
    <>
      <button 
        type="button"
        aria-label={isOpen ? "Fechar menu" : "Abrir menu"}
        aria-expanded={isOpen}
        className="z-[60] mr-2 rounded-md p-2 hover:bg-gray-100 md:hidden"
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
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Fechar menu"
            className="absolute inset-0 bg-black/50"
            onClick={() => setIsOpen(false)}
          />
          
          <div className="absolute inset-y-0 left-0 z-50 h-dvh w-[85vw] max-w-sm animate-slideIn overflow-y-auto bg-card text-card-foreground shadow-lg">
            <div className="flex items-center justify-between border-b border-border p-4">
              <span className="font-bold text-lg">Menu</span>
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
            
            {/* HeaderBottom Mobile - Versão Desktop dentro do menu */}
            <div className="p-4">
              <HeaderBottom />
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes slideIn {
          from {
            transform: translateX(-100%);
          }
          to {
            transform: translateX(0);
          }
        }
        .animate-slideIn {
          animation: slideIn 0.3s ease-out forwards;
        }
      `}</style>
    </>
  );
}