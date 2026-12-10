// src/lib/nfe/storage-service.ts
import 'server-only';

import { getAdminClient } from '@/lib/supabase-admin';

export class NFeStorageService {
  private supabase = getAdminClient();

  async salvarXML(chave: string, xml: string, numero: number, serie: number) {
    try {
      if (!chave || !xml) {
        throw new Error('Chave ou XML não fornecido');
      }

      const fileName = `${chave}.xml`;
      // ISSO É DENTRO DO BUCKET, NÃO É DIRETÓRIO LOCAL!
      const filePath = `${new Date().getFullYear()}/${numero.toString().padStart(9, '0')}-${serie}/${fileName}`;

      console.log('📤 Salvando XML:', { 
        bucket: 'nfe-xml', 
        path: filePath,
        tamanho: xml.length 
      });

      // Converter string XML para Blob
      const blob = new Blob([xml], { type: 'application/xml' });

      // Fazer upload
      const { data, error } = await this.supabase.storage
        .from('nfe-xml')
        .upload(filePath, blob, {
          contentType: 'application/xml',
          upsert: true,
          cacheControl: '3600'
        });

      if (error) {
        console.error('❌ Erro no upload:', error);
        throw error;
      }

      console.log('✅ XML salvo com sucesso:', { path: filePath });

      return {
        success: true,
        path: filePath,
        fullPath: data?.fullPath,
        id: data?.id
      };

    } catch (error) {
      console.error('❌ Erro ao salvar XML:', error);
      throw error;
    }
  }

  async salvarDANFE(chave: string, pdfBuffer: Buffer, numero: number, serie: number) {
    try {
      if (!chave || !pdfBuffer) {
        throw new Error('Chave ou PDF não fornecido');
      }

      const fileName = `${chave}.pdf`;
      // ISSO É DENTRO DO BUCKET, NÃO É DIRETÓRIO LOCAL!
      const filePath = `${new Date().getFullYear()}/${numero.toString().padStart(9, '0')}-${serie}/${fileName}`;

      console.log('📤 Salvando DANFE:', { 
        bucket: 'nfe-danfe', 
        path: filePath,
        tamanho: pdfBuffer.length 
      });

      // Fazer upload
      const { data, error } = await this.supabase.storage
        .from('nfe-danfe')
        .upload(filePath, pdfBuffer, {
          contentType: 'application/pdf',
          upsert: true,
          cacheControl: '3600'
        });

      if (error) {
        console.error('❌ Erro no upload:', error);
        throw error;
      }

      console.log('✅ DANFE salvo com sucesso:', { path: filePath });

      return {
        success: true,
        path: filePath,
        fullPath: data?.fullPath,
        id: data?.id
      };

    } catch (error) {
      console.error('❌ Erro ao salvar DANFE:', error);
      throw error;
    }
  }

  async buscarXML(chave: string): Promise<string | null> {
    try {
      // Primeiro busca no banco o caminho
      const { data: nfe } = await this.supabase
        .from('notas_fiscais')
        .select('caminho_xml')
        .eq('chave_acesso', chave)
        .single();

      if (!nfe?.caminho_xml) {
        console.log('⚠️ Caminho do XML não encontrado para chave:', chave);
        return null;
      }

      console.log('📥 Buscando XML:', nfe.caminho_xml);

      const { data, error } = await this.supabase.storage
        .from('nfe-xml')
        .download(nfe.caminho_xml);

      if (error) {
        console.error('❌ Erro ao baixar XML:', error);
        return null;
      }

      const xmlString = await data.text();
      console.log('✅ XML encontrado, tamanho:', xmlString.length);

      return xmlString;

    } catch (error) {
      console.error('❌ Erro ao buscar XML:', error);
      return null;
    }
  }

  async buscarDANFE(chave: string): Promise<string | null> {
    try {
      const { data: nfe } = await this.supabase
        .from('notas_fiscais')
        .select('id')
        .eq('chave_acesso', chave)
        .single();

      if (!nfe?.id) {
        console.log('⚠️ Caminho do DANFE não encontrado para chave:', chave);
        return null;
      }

      return `/api/nfe/${nfe.id}/documento?tipo=danfe`;

    } catch (error) {
      console.error('❌ Erro ao buscar DANFE:', error);
      return null;
    }
  }

  async deletarXML(path: string): Promise<boolean> {
    try {
      console.log('🗑️ Deletando XML:', path);

      const { error } = await this.supabase.storage
        .from('nfe-xml')
        .remove([path]);

      if (error) {
        console.error('❌ Erro ao deletar XML:', error);
        return false;
      }

      console.log('✅ XML deletado com sucesso');
      return true;

    } catch (error) {
      console.error('❌ Erro ao deletar XML:', error);
      return false;
    }
  }

  async deletarDANFE(path: string): Promise<boolean> {
    try {
      console.log('🗑️ Deletando DANFE:', path);

      const { error } = await this.supabase.storage
        .from('nfe-danfe')
        .remove([path]);

      if (error) {
        console.error('❌ Erro ao deletar DANFE:', error);
        return false;
      }

      console.log('✅ DANFE deletado com sucesso');
      return true;

    } catch (error) {
      console.error('❌ Erro ao deletar DANFE:', error);
      return false;
    }
  }

  async listarXMLs(ano?: string): Promise<any[]> {
    try {
      const path = ano ? `${ano}` : '';
      
      const { data, error } = await this.supabase.storage
        .from('nfe-xml')
        .list(path);

      if (error) {
        console.error('❌ Erro ao listar XMLs:', error);
        return [];
      }

      return data;

    } catch (error) {
      console.error('❌ Erro ao listar XMLs:', error);
      return [];
    }
  }

  async listarDANFEs(ano?: string): Promise<any[]> {
    try {
      const path = ano ? `${ano}` : '';
      
      const { data, error } = await this.supabase.storage
        .from('nfe-danfe')
        .list(path);

      if (error) {
        console.error('❌ Erro ao listar DANFEs:', error);
        return [];
      }

      return data;

    } catch (error) {
      console.error('❌ Erro ao listar DANFEs:', error);
      return [];
    }
  }
}

// Exportar instância única
export const nfeStorage = new NFeStorageService();