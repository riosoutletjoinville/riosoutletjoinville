// src/hooks/useMercadoLivreConfig.ts
import { useState, useEffect } from 'react';

export interface MercadoLivreConfig {
  redirectUri: string;
  baseUrl: string;
  appId: string;
  clientSecretConfigured: boolean;
}

export const useMercadoLivreConfig = () => {
  const [config, setConfig] = useState<MercadoLivreConfig>({
    redirectUri: '',
    baseUrl: '',
    appId: '',
    clientSecretConfigured: false,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // src/hooks/useMercadoLivreConfig.ts
useEffect(() => {
  const loadConfig = async () => {
    try {
      setIsLoading(true);
      
      const response = await fetch('/api/mercadolibre/config', {
        cache: 'no-store',
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || 'Erro ao carregar configuração');
      }

      setConfig({
        redirectUri: result.redirectUri || '',
        baseUrl: result.baseUrl || '',
        appId: result.appId || '',
        clientSecretConfigured: result.clientSecretConfigured === true,
      });
    } catch (err) {
      setError('Erro ao carregar configuração');
      console.error('Erro no hook useMercadoLivreConfig:', err);
    } finally {
      setIsLoading(false);
    }
  };

  loadConfig();
}, []);
  const updateConfig = async (newConfig: Partial<MercadoLivreConfig>) => {
    try {
      setIsLoading(true);
      const updatedConfig = { ...config, ...newConfig };
      
      setConfig(updatedConfig);
      
      // ❌ REMOVA o localStorage - use apenas variáveis de ambiente
      // localStorage.setItem('ml_config', JSON.stringify(updatedConfig));
      
      console.warn('⚠️ Configurações atualizadas apenas em memória. Para persistir, atualize o .env');
      
      return true;
    } catch (err) {
      setError('Erro ao atualizar configuração');
      console.error('Erro ao atualizar configuração:', err);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const syncWithMercadoLivre = async (): Promise<boolean> => {
    try {
      console.log('Configuração atual:', config);
      return true;
    } catch (err) {
      console.error('Erro ao sincronizar com Mercado Livre:', err);
      return false;
    }
  };

  const validateConfig = (): { isValid: boolean; errors: string[] } => {
    const errors: string[] = [];
    
    if (!config.redirectUri) errors.push('URL de redirecionamento não configurada');
    if (!config.appId) errors.push('App ID não configurado');
    if (!config.clientSecretConfigured) {
      errors.push('Client Secret não configurado no servidor');
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  };

  return {
    config,
    isLoading,
    error,
    updateConfig,
    syncWithMercadoLivre,
    validateConfig,
    clearError: () => setError(null)
  };
};