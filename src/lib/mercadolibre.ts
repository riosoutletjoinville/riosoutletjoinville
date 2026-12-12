// src/lib/mercadolibre.ts
import axios from "axios";
import { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseSingleton, getAuthenticatedUser } from "./supabase-browser";
const supabase = getSupabaseSingleton();
import { mercadoLivreProductsService, MLProduct } from "./products";

export class MercadoLivreService {
  private baseURL = "https://api.mercadolibre.com";

  // Método para obter configuração dinâmica
  private async getConfig() {
    return {
      redirectUri: process.env.NEXT_PUBLIC_MERCADO_LIVRE_REDIRECT_URI,
      appId: process.env.NEXT_PUBLIC_MERCADO_LIVRE_APP_ID,
    };
  }

  async checkConfig(): Promise<{ isValid: boolean; errors: string[] }> {
    try {
      const response = await fetch("/api/mercadolibre/config", {
        cache: "no-store",
      });
      const config = await response.json();
      if (!response.ok) {
        throw new Error(config.error || "Falha ao verificar configuração");
      }

      const errors: string[] = [];
      if (!config.appId) errors.push("App ID não configurado");
      if (!config.redirectUri) errors.push("Redirect URI não configurado");
      if (!config.clientSecretConfigured) {
        errors.push("Client Secret não configurado no servidor");
      }

      return { isValid: errors.length === 0, errors };
    } catch (error) {
      console.error("Failed to load Mercado Livre configuration", error);
      return {
        isValid: false,
        errors: ["Não foi possível verificar a configuração do Mercado Livre"],
      };
    }
  }

  // src/lib/mercadolibre.ts
  async getAuthUrl(state?: string): Promise<string> {
    const config = await this.getConfig();

    if (!config.appId || !config.redirectUri) {
      throw new Error("Configuração do Mercado Livre não encontrada");
    }

    const authUrl = new URL("https://auth.mercadolivre.com.br/authorization");
    authUrl.searchParams.append("response_type", "code");
    authUrl.searchParams.append("client_id", config.appId);
    authUrl.searchParams.append("redirect_uri", config.redirectUri);

    // ✅ CORRETO: escopos separados por ESPAÇO
    authUrl.searchParams.append("scope", "offline_access read write");

    if (state) {
      authUrl.searchParams.append("state", state);
    }

    return authUrl.toString();
  }

  async authenticate(code: string, state: string) {
    const response = await fetch("/api/mercadolibre/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, state }),
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Falha na autenticação com Mercado Livre");
    }
    return result;
  }

  async refreshToken() {
    const response = await fetch("/api/mercadolibre/token/refresh", {
      method: "POST",
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Falha ao renovar token do Mercado Livre");
    }
    return result;
  }

  async getUserInfo(accessToken: string) {
    try {
      const response = await axios.get(`${this.baseURL}/users/me`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      return response.data;
    } catch (error) {
      console.error("Erro ao buscar informações do usuário:", error);
      throw error;
    }
  }

  async getOrders(accessToken: string, filters?: unknown) {
    try {
      const response = await axios.get(`${this.baseURL}/orders/search`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        params: filters,
      });

      return response.data;
    } catch (error) {
      console.error("Erro ao buscar pedidos:", error);
      throw error;
    }
  }

  async getItems(accessToken: string, filters?: unknown) {
    try {
      const response = await axios.get(
        `${this.baseURL}/users/me/items/search`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          params: filters,
        },
      );

      return response.data;
    } catch (error) {
      console.error("Erro ao buscar itens:", error);
      throw error;
    }
  }

  async isUserConnected(supabaseClient?: SupabaseClient): Promise<boolean> {
  const client = supabaseClient || supabase;
  try {
    const user = await getAuthenticatedUser(client);
    if (!user) return false;

    const { data: tokens, error } = await client
      .from("mercado_livre_tokens")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) return false;
    return !!tokens;
  } catch {
    return false;
  }
}

async getConnectionInfo(supabaseClient?: SupabaseClient) {
  const client = supabaseClient || supabase;
  try {
    const user = await getAuthenticatedUser(client);
    if (!user) return null;

    const { data, error } = await client
      .from("mercado_livre_tokens")
      .select("user_id, ml_user_id, ml_nickname, updated_at, expires_in")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) return null;
    return data;
  } catch {
    return null;
  }
}

  async getProducts(supabaseClient?: SupabaseClient): Promise<MLProduct[]> {
    return await mercadoLivreProductsService.getUserProducts(supabaseClient);
  }

  async publishProduct(
    productId: string,
  ): Promise<{ id: string; status: string }> {
    return await mercadoLivreProductsService.publishProduct(productId);
  }

  async updateProduct(
    productId: string,
  ): Promise<{ id: string; status: string }> {
    return await mercadoLivreProductsService.updateProduct(productId);
  }

  async updateStock(
    productId: string,
  ): Promise<{ id: string; available_quantity: number }> {
    return await mercadoLivreProductsService.updateStock(productId);
  }

  async createProduct(accessToken: string, productData: unknown) {
    try {
      const response = await axios.post(`${this.baseURL}/items`, productData, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      });
      return response.data;
    } catch (error) {
      console.error("Erro ao criar produto:", error);
      throw error;
    }
  }

  async getProduct(accessToken: string, itemId: string) {
    try {
      const response = await axios.get(`${this.baseURL}/items/${itemId}`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });
      return response.data;
    } catch (error) {
      console.error("Erro ao buscar produto:", error);
      throw error;
    }
  }

  async deleteProduct(accessToken: string, itemId: string) {
    try {
      const response = await axios.delete(`${this.baseURL}/items/${itemId}`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });
      return response.data;
    } catch (error) {
      console.error("Erro ao deletar produto:", error);
      throw error;
    }
  }

  async updatePrice(accessToken: string, itemId: string, price: number) {
    try {
      const response = await axios.put(
        `${this.baseURL}/items/${itemId}`,
        {
          price: price,
        },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
        },
      );
      return response.data;
    } catch (error) {
      console.error("Erro ao atualizar preço:", error);
      throw error;
    }
  }

  // ========== PEDIDOS ==========
  async getOrder(accessToken: string, orderId: string) {
    try {
      const response = await axios.get(`${this.baseURL}/orders/${orderId}`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });
      return response.data;
    } catch (error) {
      console.error("Erro ao buscar pedido:", error);
      throw error;
    }
  }

  async getOrdersByStatus(
    accessToken: string,
    status: string,
    offset = 0,
    limit = 50,
  ) {
    try {
      const sellerId = await this.getUserSellerId(accessToken);

      const params = {
        seller: sellerId,
        ["order.status"]: status, // Notação de colchetes
        offset,
        limit,
      };

      const response = await axios.get(`${this.baseURL}/orders/search`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        params: params,
      });
      return response.data;
    } catch (error) {
      console.error("Erro ao buscar pedidos por status:", error);
      throw error;
    }
  }

  async updateOrderStatus(
    accessToken: string,
    orderId: string,
    status: string,
  ) {
    try {
      const response = await axios.put(
        `${this.baseURL}/orders/${orderId}`,
        {
          status: status,
        },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
        },
      );
      return response.data;
    } catch (error) {
      console.error("Erro ao atualizar status do pedido:", error);
      throw error;
    }
  }

  // ========== CATEGORIAS E ATRIBUTOS ==========
  async getCategories(siteId: string = "MLB") {
    try {
      const response = await axios.get(
        `${this.baseURL}/sites/${siteId}/categories`,
      );
      return response.data;
    } catch (error) {
      console.error("Erro ao buscar categorias:", error);
      throw error;
    }
  }

  async getCategoryAttributes(categoryId: string) {
    try {
      const response = await axios.get(
        `${this.baseURL}/categories/${categoryId}/attributes`,
      );
      return response.data;
    } catch (error) {
      console.error("Erro ao buscar atributos da categoria:", error);
      throw error;
    }
  }

  // ========== PERGUNTAS E RESPOSTAS ==========
  async getQuestions(accessToken: string, filters?: unknown) {
    try {
      const response = await axios.get(
        `${this.baseURL}/my/received_questions/search`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          params: filters,
        },
      );
      return response.data;
    } catch (error) {
      console.error("Erro ao buscar perguntas:", error);
      throw error;
    }
  }

  async answerQuestion(
    accessToken: string,
    questionId: string,
    answer: string,
  ) {
    try {
      const response = await axios.post(
        `${this.baseURL}/answers`,
        {
          question_id: questionId,
          text: answer,
        },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
        },
      );
      return response.data;
    } catch (error) {
      console.error("Erro ao responder pergunta:", error);
      throw error;
    }
  }

  // ========== FRETE ==========
  async calculateShipping(accessToken: string, shippingData: unknown) {
    try {
      const response = await axios.post(
        `${this.baseURL}/users/me/shipping_options`,
        shippingData,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
        },
      );
      return response.data;
    } catch (error) {
      console.error("Erro ao calcular frete:", error);
      throw error;
    }
  }

  // ========== UTILITÁRIOS ==========
  private async getUserSellerId(accessToken: string): Promise<string> {
    try {
      const userInfo = await this.getUserInfo(accessToken);
      return userInfo.id;
    } catch (error) {
      console.error("Erro ao obter ID do vendedor:", error);
      throw error;
    }
  }

  async getAccessToken(): Promise<string | null> {
    console.log("🔍 [getAccessToken] Buscando token...");

    try {
      const user = await getAuthenticatedUser(supabase);

      if (!user) {
        console.log("❌ [getAccessToken] Usuário não autenticado");
        return null;
      }

      console.log("✅ [getAccessToken] User ID:", user.id);

      const { data: tokens, error } = await supabase
        .from("mercado_livre_tokens")
        .select("access_token, refresh_token, expires_in, updated_at")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        console.error("❌ [getAccessToken] Erro ao buscar token:", error);
        return null;
      }

      if (!tokens?.access_token) {
        console.log("❌ [getAccessToken] Nenhum token encontrado");
        return null;
      }

      const updatedAt = new Date(tokens.updated_at);
      const expiresIn = tokens.expires_in || 21600;
      const expiresAt = new Date(updatedAt.getTime() + expiresIn * 1000);
      const now = new Date();
      const isExpired = now > expiresAt;
      const isNearExpiry = expiresAt.getTime() - now.getTime() < 5 * 60 * 1000;

      if (isExpired || isNearExpiry) {
        if (!tokens.refresh_token) return null;
        return await this.refreshAccessToken();
      }

      return tokens.access_token;
    } catch (error) {
      console.error("💥 [getAccessToken] Erro:", error);
      return null;
    }
  }

  async refreshAccessToken(): Promise<string | null> {
    try {
      const user = await getAuthenticatedUser(supabase);
      if (!user) return null;

      const response = await fetch("/api/mercadolibre/token/refresh", {
        method: "POST",
      });
      if (!response.ok) return null;

      const { data: tokens, error } = await supabase
        .from("mercado_livre_tokens")
        .select("access_token")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) throw error;
      return tokens?.access_token ?? null;
    } catch (error) {
      console.error("Failed to refresh Mercado Livre access token", error);
      return null;
    }
  }
  // ========== WEBHOOKS ==========
  async createWebhook(accessToken: string, webhookData: unknown) {
    try {
      const response = await axios.post(
        `${this.baseURL}/my/apps/${process.env.NEXT_PUBLIC_MERCADO_LIVRE_APP_ID}/webhooks`,
        webhookData,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
        },
      );
      return response.data;
    } catch (error) {
      console.error("Erro ao criar webhook:", error);
      throw error;
    }
  }

  async getWebhooks(accessToken: string) {
    try {
      const response = await axios.get(
        `${this.baseURL}/my/apps/${process.env.NEXT_PUBLIC_MERCADO_LIVRE_APP_ID}/webhooks`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      );
      return response.data;
    } catch (error) {
      console.error("Erro ao buscar webhooks:", error);
      throw error;
    }
  }

  // ========== NOTIFICAÇÕES ==========
  async processNotification(
    accessToken: string,
    topic: string,
    resource: string,
  ) {
    try {
      switch (topic) {
        case "items":
          return await this.processItemNotification(accessToken, resource);
        case "orders_v2":
          return await this.processOrderNotification(accessToken, resource);
        case "questions":
          return await this.processQuestionNotification(accessToken, resource);
        case "messages":
          return await this.processMessageNotification(accessToken, resource);
        default:
          console.log("Tópico não processado:", topic);
          return null;
      }
    } catch (error) {
      console.error("Erro ao processar notificação:", error);
      throw error;
    }
  }

  private async processItemNotification(accessToken: string, resource: string) {
    const itemId = resource.split("/").pop();
    console.log("Processando item:", itemId);

    // Implementar lógica de sincronização do produto
    // Removida a variável não utilizada 'item'
    await this.getProduct(accessToken, itemId!);
    // Sincronizar com seu banco de dados
  }

  private async processOrderNotification(
    accessToken: string,
    resource: string,
  ) {
    const orderId = resource.split("/").pop();
    console.log("Processando pedido:", orderId);

    // Implementar lógica de processamento do pedido
    // Removida a variável não utilizada 'order'
    await this.getOrder(accessToken, orderId!);
    // Sincronizar com sua tabela de pedidos
  }

  private async processQuestionNotification(
    accessToken: string,
    resource: string,
  ) {
    const questionId = resource.split("/").pop();
    console.log("Processando pergunta:", questionId);

    // Implementar lógica de tratamento de perguntas
  }

  private async processMessageNotification(
    accessToken: string,
    resource: string,
  ) {
    const messageId = resource.split("/").pop();
    console.log("Processando mensagem:", messageId);

    // Implementar lógica de tratamento de mensagens
  }
}

export const mercadoLivreService = new MercadoLivreService();
