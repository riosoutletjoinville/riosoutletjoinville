//src/app/dashboard/pedidos/PedidosContent.tsx
"use client";
export const dynamic = "force-dynamic";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { generatePedidoPDF } from "@/lib/generatePedidoPDF";
import VisualizarPedidoModal from "@/components/dashboard/pedidos/VisualizarPedidoModal";
import { formatBrasiliaDate, formatBrasiliaTime, getBrasiliaISOString } from "@/lib/dateUtils";

import {
  Eye,
  Search,
  FileText,
  Download,
  X,
  Edit,
  RefreshCw,
} from "lucide-react";
import PrePedidoModal from "@/components/dashboard/pedidos/PrePedidoModal";
import PrePedidoPreview from "@/components/dashboard/pedidos/PrePedidoPreview";
import { generatePDF } from "@/lib/generatePDF";
import Swal from "sweetalert2";
import {
  ItemPedido,
  Produto,
  Cliente,
  Parcela,
} from "@/components/dashboard/pedidos/PrePedidoModal";
import EditarPedidoModal from "@/components/dashboard/pedidos/EditarPedidoModal";
import { NFeStatusBadge } from "@/components/dashboard/nfe/NFeStatusBadge";
import AcoesPedidoModal from "@/components/dashboard/pedidos/AcoesPedidoModal";
import { PedidosTableSkeleton } from "@/components/dashboard/pedidos/PedidosTableSkeleton";

export interface Pedido {
  id: string;
  cliente_id: string;
  total: number;
  status: string;
  data_pedido: string;
  created_at: string;
  pre_pedido_id?: string;
  observacoes?: string;
  origem_pedido?: string;
  condicao_pagamento?: string;
  nfe_status?:
    | "pendente"
    | "processando"
    | "autorizada"
    | "cancelada"
    | "rejeitada"
    | "denegada";
  nfe_url?: string;
  notas_fiscais?: NotaFiscal[];
  tipo_pedido_id?: string;
  tipo_pedido?: {
    id: string;
    nome: string;
    cor: string;
  };
  cliente: {
    razao_social?: string;
    nome_fantasia?: string;
    cnpj?: string;
    nome?: string;
    sobrenome?: string;
    cpf?: string;
  };
  pedido_itens?: PedidoItem[];
  status_pedido?: {
    id: string;
    nome: string;
    categoria: string;
    descricao: string;
    cor: string;
  };
  justificativa_tipo?: string;
  local_trabalho_ped?: string;
  vendedor_nome?: string;
  vendedor_email?: string;
  vendedor_telefone?: string;
}

export interface PrePedido {
  id: string;
  cliente_id: string;
  total: number;
  status: string;
  created_at: string;
  observacoes: string;
  condicao_pagamento: string;
  itens: ItemPedido[];
  usuario_id?: string;
  tipo_cancelamento?: string;
  tipo_pedido_id?: string;
  tipo_pedido?: {
    id: string;
    nome: string;
    cor: string;
    icone?: string;
    requer_justificativa: boolean;
    afeta_estoque: boolean;
  };
  justificativa_tipo?: string;
  local_trabalho_ped?: string;
  nao_baixar_estoque?: boolean;
  cliente: {
    id: string;
    tipo_cliente: "juridica" | "fisica";
    razao_social?: string;
    nome_fantasia?: string;
    cnpj?: string;
    nome?: string;
    sobrenome?: string;
    cpf?: string;
    email?: string;
    telefone?: string;
    cidade?: string;
    estado?: string;
    endereco?: string;
    numero?: string;
    complemento?: string;
    bairro?: string;
    local_trabalho?: string;
  } | null;
  usuario?: {
    id: string;
    nome: string;
    email: string;
    tipo: string;
    local_trabalho?: string;
    phone?: string;
  } | null;
}

export interface PedidoSaveData {
  cliente: Cliente;
  itens: ItemPedido[];
  total: number;
  observacoes: string;
  condicaoPagamento: string;
  clienteId: string;
  usuarioId: string;
  localTrabalho?: string;
  condicaoPagamentoId?: string;
  parcelas?: Parcela[];
  pedidoAnterior?: {
    id: string;
    total: number;
    saldo_restante: number;
    cliente: Cliente;
  };
  saldoPedidoAnterior?: number;
  valorProdutosNovos?: number;
  vendedor?: {
    nome: string;
    email: string;
    telefone: string;
    local_trabalho: string;
  };
  naoBaixarEstoque?: boolean;
}

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  tipo: string;
  local_trabalho?: string;
  phone?: string;
}

export interface PedidoItem {
  id: string;
  pedido_id: string;
  produto_id: string;
  quantidade: number;
  preco_unitario: number;
  subtotal: number;
  desconto: number;
  tamanhos: { [tamanho: string]: number };
  filial: string;
  embargue: string;
  produto: Produto;
}

export interface ParcelaParaAtualizar {
  id: string;
  observacao?: string;
  status: string;
}

export interface NotaFiscal {
  id: string;
  status:
    | "pendente"
    | "processando"
    | "autorizada"
    | "cancelada"
    | "rejeitada"
    | "denegada";
  danfe_url: string | null;
  created_at: string;
  data_emissao: string | null;
}

function ResponsiveTableCell({
  label,
  children,
  valueClassName = "",
}: {
  label: string;
  children: ReactNode;
  valueClassName?: string;
}) {
  return (
    <td className="flex items-start justify-between gap-3 border-b border-gray-100 px-0 py-2 text-sm last:border-0 lg:table-cell lg:border-0 lg:px-6 lg:py-4">
      <span className="shrink-0 text-xs font-medium text-gray-500 lg:hidden">
        {label}
      </span>
      <div
        className={`min-w-0 break-words text-right lg:text-left ${valueClassName}`}
      >
        {children}
      </div>
    </td>
  );
}

export default function PedidosContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [pedidoParaVisualizar, setPedidoParaVisualizar] = useState<
    string | null
  >(null);
  // Estados para abas
  const [activeTab, setActiveTab] = useState<"pedidos" | "pre-pedidos">(
    "pedidos",
  );

  const [selectedOrderForActions, setSelectedOrderForActions] =
    useState<Pedido | null>(null);
  const [showAcoesModal, setShowAcoesModal] = useState(false);

  const [selectedOrderForNFe, setSelectedOrderForNFe] = useState<Pedido | null>(
    null,
  );
  const [showNFeModal, setShowNFeModal] = useState(false);
  const [nfeLoading, setNfeLoading] = useState(false);

  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [prePedidos, setPrePedidos] = useState<PrePedido[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPrePedidoModal, setShowPrePedidoModal] = useState(false);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [usuarioSelecionado, setUsuarioSelecionado] = useState<Usuario | null>(
    null,
  );

  const [statusFilter, setStatusFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedPrePedido, setSelectedPrePedido] = useState<PrePedido | null>(
    null,
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [pedidoEditando, setPedidoEditando] = useState<
    PrePedido | Pedido | null
  >(null);
  const [showEditarPedidoModal, setShowEditarPedidoModal] = useState(false);
  const itemsPerPage = 10;

  const loadPedidos = async () => {
    try {
      const { data, error } = await supabase
        .from("pedidos")
        .select(
          `
        *,
        vendedor_nome,
        vendedor_email, 
        vendedor_telefone,
        cliente:clientes (
          razao_social,
          nome_fantasia,
          cnpj,
          nome,
          sobrenome,
          cpf,
          local_trabalho
        ),
        pedido_itens (
          id,
          produto_id,
          quantidade,
          preco_unitario,
          subtotal,
          desconto,
          tamanhos,
          filial,
          embargue,
          produto:produtos (
            id,
            titulo,
            preco,
            preco_prod,
            modelo_prod,
            ncm
          )
        ),
        notas_fiscais:notas_fiscais (
          id,
          status,
          danfe_url,
          created_at,
          data_emissao
        )
      `,
        )
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Processar os pedidos com tipagem explícita
      const pedidosComNF = (data || []).map((pedido: any) => {
        // Tipar as notas fiscais
        const notasFiscais = (pedido.notas_fiscais || []) as NotaFiscal[];

        // Ordenar as notas fiscais por data_emissao (mais recente primeiro)
        const nfsOrdenadas = [...notasFiscais].sort((a, b) => {
          // Primeiro tenta ordenar por data_emissao
          if (a.data_emissao && b.data_emissao) {
            return (
              new Date(b.data_emissao).getTime() -
              new Date(a.data_emissao).getTime()
            );
          }
          // Se não tiver data_emissao, ordena por created_at
          if (a.created_at && b.created_at) {
            return (
              new Date(b.created_at).getTime() -
              new Date(a.created_at).getTime()
            );
          }
          return 0;
        });

        const nfMaisRecente = nfsOrdenadas[0];

        return {
          ...pedido,
          nfe_status: nfMaisRecente?.status || "pendente",
          nfe_url: nfMaisRecente?.id
            ? `/api/nfe/${nfMaisRecente.id}/documento?tipo=danfe`
            : null,
        };
      });

      setPedidos(pedidosComNF);
    } catch (error) {
      console.error("Erro ao carregar pedidos:", error);
    }
  };

  const loadUsuarios = async () => {
    try {
      if (user) {
        // USAR A API EM VEZ DE CONSULTA DIRETA
        const response = await fetch("/api/usuario/perfil");
        const data = await response.json();

        if (response.ok && data.perfil) {
          const usuario = {
            id: data.perfil.id,
            nome: data.perfil.nome,
            email: data.perfil.email,
            tipo: data.perfil.tipo,
            local_trabalho: data.perfil.local_trabalho || "",
            phone: data.perfil.phone || "",
          };
          setUsuarios([usuario]);
          setUsuarioSelecionado(usuario);
        } else {
          // Fallback: criar perfil básico com dados do auth
          const usuarioFallback = {
            id: user.id,
            nome: user.email?.split("@")[0] || "Usuário",
            email: user.email || "",
            tipo: "usuario",
            local_trabalho: "",
            phone: "",
          };
          setUsuarios([usuarioFallback]);
          setUsuarioSelecionado(usuarioFallback);
        }
      }
    } catch (error) {
      console.error("Erro ao carregar usuários:", error);
      // Fallback
      if (user) {
        const usuarioFallback = {
          id: user.id,
          nome: user.email?.split("@")[0] || "Usuário",
          email: user.email || "",
          tipo: "usuario",
          local_trabalho: "",
          phone: "",
        };
        setUsuarios([usuarioFallback]);
        setUsuarioSelecionado(usuarioFallback);
      }
    }
  };

  const loadPrePedidos = async () => {
  try {
    // Buscar todos os pré-pedidos de uma vez com os dados relacionados
    const { data, error } = await supabase
      .from("pre_pedidos")
      .select(
        `
        id,
        cliente_id,
        total,
        status,
        created_at,
        observacoes,
        condicao_pagamento,
        itens,
        usuario_id,
        tipo_pedido_id,
        justificativa_tipo,
        local_trabalho_ped,
        nao_baixar_estoque,
        tipo_pedido:tipos_pedido (
          id,
          nome,
          cor,
          icone,
          requer_justificativa,
          afeta_estoque
        ),
        cliente:clientes (
          id,
          razao_social,
          nome_fantasia,
          cnpj,
          nome,
          sobrenome,
          cpf,
          email,
          telefone,
          cidade,
          estado,
          endereco,
          numero,
          complemento,
          bairro,
          tipo_cliente,
          local_trabalho
        )
      `,
      )
      .order("created_at", { ascending: false });

    if (error) throw error;

    // Buscar TODOS os usuários necessários de uma só vez
    const userIds = (data || [])
      .map(item => item.usuario_id)
      .filter(id => id !== null && id !== undefined);

    let usuariosMap = new Map();
    if (userIds.length > 0) {
      const { data: usuarios, error: usuariosError } = await supabase
        .from("usuarios")
        .select("*")
        .in("id", userIds);

      if (!usuariosError && usuarios) {
        usuariosMap = new Map(usuarios.map(u => [u.id, u]));
      }
    }

    // Processar os dados com os usuários já carregados
    const prePedidosComUsuarios = (data || []).map((item) => {
      const usuarioData = item.usuario_id ? usuariosMap.get(item.usuario_id) : null;
      
      const clienteData = Array.isArray(item.cliente)
        ? item.cliente[0]
        : item.cliente;

      return {
        ...item,
        usuario: usuarioData,
        tipo_pedido: Array.isArray(item.tipo_pedido)
          ? item.tipo_pedido[0]
          : item.tipo_pedido,
        cliente: clienteData
          ? {
              id: clienteData.id,
              tipo_cliente: clienteData.tipo_cliente || "juridica",
              razao_social: clienteData.razao_social || "",
              nome_fantasia: clienteData.nome_fantasia || "",
              cnpj: clienteData.cnpj || "",
              nome: clienteData.nome || "",
              sobrenome: clienteData.sobrenome || "",
              cpf: clienteData.cpf || "",
              email: clienteData.email || "",
              telefone: clienteData.telefone || "",
              cidade: clienteData.cidade || "",
              estado: clienteData.estado || "",
              endereco: clienteData.endereco || "",
              numero: clienteData.numero || "",
              complemento: clienteData.complemento || "",
              bairro: clienteData.bairro || "",
              local_trabalho: clienteData.local_trabalho || "",
            }
          : null,
      };
    });

    setPrePedidos(prePedidosComUsuarios);
    setLoading(false);
  } catch (error) {
    console.error("Erro ao carregar pré-pedidos:", error);
    setLoading(false);
  }
};

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }

    const loadData = async () => {
      await loadPedidos();
      await loadPrePedidos();
      await loadUsuarios();
    };

    loadData();
  }, [user, authLoading]);

  const handleAcoesPosVenda = (pedido: Pedido) => {
    setSelectedOrderForActions(pedido);
    setShowAcoesModal(true);
  };

  const atualizarParcelasPedidoAnterior = async (
    pedidoAnteriorId: string,
    novoPedidoId: string,
  ) => {
    try {
      // Buscar todas as parcelas pendentes do pedido anterior
      const { data: parcelas, error } = await supabase
        .from("pre_pedido_parcelas")
        .select("*")
        .eq("pre_pedido_id", pedidoAnteriorId)
        .eq("status", "pendente");

      if (error) throw error;

      // Atualizar cada parcela com observação de vinculação
      const atualizacoes: Promise<void>[] = (parcelas || []).map(
        async (parcela: ParcelaParaAtualizar) => {
          const observacaoAtual = parcela.observacao || "";
          const novaObservacao = observacaoAtual
            ? `${observacaoAtual}; Vinculada ao pedido ${novoPedidoId}`
            : `Vinculada ao pedido ${novoPedidoId}`;

          const { error: updateError } = await supabase
            .from("pre_pedido_parcelas")
            .update({
              observacao: novaObservacao,
              status: "vinculada",
            })
            .eq("id", parcela.id);

          if (updateError) throw updateError;
        },
      );

      await Promise.all(atualizacoes);

      return true;
    } catch (error) {
      console.error("Erro ao atualizar parcelas do pedido anterior:", error);
      return false;
    }
  };

  const handleSavePrePedido = async (pedidoData: PedidoSaveData) => {
    try {
      setLoading(true);

      const prePedidoData = {
        cliente_id: pedidoData.clienteId,
        itens: pedidoData.itens,
        total: pedidoData.total,
        observacoes: pedidoData.observacoes,
        condicao_pagamento: pedidoData.condicaoPagamento,
        condicao_pagamento_id:
          pedidoData.condicaoPagamentoId &&
          pedidoData.condicaoPagamentoId !== "custom"
            ? pedidoData.condicaoPagamentoId
            : null,
        pedido_anterior_id: pedidoData.pedidoAnterior?.id,
        saldo_pedido_anterior: pedidoData.saldoPedidoAnterior || 0,
        valor_produtos_novos: pedidoData.valorProdutosNovos || pedidoData.total,
        status: "confirmado",
        usuario_id: pedidoData.usuarioId,
        local_trabalho_ped: pedidoData.localTrabalho || "",
        nao_baixar_estoque: pedidoData.naoBaixarEstoque || false,
        created_at: getBrasiliaISOString(),
        updated_at: getBrasiliaISOString(),
      };

      const { data: prePedido, error: pedidoError } = await supabase
        .from("pre_pedidos")
        .insert(prePedidoData)
        .select()
        .single();

      if (pedidoError) throw pedidoError;

      if (pedidoData.pedidoAnterior?.id && prePedido.id) {
        const sucesso = await atualizarParcelasPedidoAnterior(
          pedidoData.pedidoAnterior.id,
          prePedido.id,
        );

        if (!sucesso) {
          console.warn(
            "Não foi possível atualizar as parcelas do pedido anterior",
          );
        }
      }

      if (pedidoData.parcelas && pedidoData.parcelas.length > 0) {
        const parcelasData = pedidoData.parcelas.map((parcela) => ({
          pre_pedido_id: prePedido.id,
          numero_parcela: parcela.numero,
          valor_parcela: parcela.valor,
          data_vencimento: parcela.data_vencimento,
          status: "pendente",
        }));

        const { error: parcelasError } = await supabase
          .from("pre_pedido_parcelas")
          .insert(parcelasData);

        if (parcelasError) throw parcelasError;
      }

      Swal.fire("Sucesso!", "Pré-pedido criado com sucesso!", "success");
      loadPrePedidos();
      setActiveTab("pre-pedidos"); // Muda para a aba de pré-pedidos após criar
    } catch (error) {
      console.error("Erro ao criar pré-pedido:", error);
      Swal.fire("Erro", "Não foi possível criar o pré-pedido", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleEditarPrePedido = (prePedido: PrePedido) => {
    if (prePedido.status === "convertido") {
      Swal.fire(
        "Edição não permitida",
        "Pedidos confirmados não podem ser editados. Caso necessário, cancele o pedido e crie um novo.",
        "warning",
      );
      return;
    }
    setPedidoEditando(prePedido);
    setShowEditarPedidoModal(true);
  };

  const handleDownloadPDF = async (prePedido: PrePedido) => {
    try {
      const { data: prePedidoData, error: prePedidoError } = await supabase
        .from("pre_pedidos")
        .select(
          `
        *,
        cliente:clientes (*)
      `,
        )
        .eq("id", prePedido.id)
        .single();

      if (prePedidoError) throw prePedidoError;

      let usuarioData = null;
      if (prePedidoData.usuario_id) {
        const { data: usuario, error: usuarioError } = await supabase
          .from("usuarios")
          .select("*")
          .eq("id", prePedidoData.usuario_id)
          .single();

        if (!usuarioError) {
          usuarioData = usuario;
        }
      }

      // Corrigir a estrutura dos dados para o PDF
      const pedidoData = {
        cliente: prePedidoData.cliente || prePedido.cliente,
        itens: (prePedidoData.itens || []).map((item: ItemPedido) => ({
          produto: {
            id: item.produto?.id || "",
            titulo: item.produto?.titulo || "Produto sem nome",
            preco_prod: item.produto?.preco_prod || item.preco_unitario || 0,
            codigo: item.produto?.codigo || "",
            ncm: item.produto?.ncm || "",
            imagem_principal: item.produto?.imagem_principal || "",
          },
          quantidade: item.quantidade || 0,
          preco_unitario: item.preco_unitario || 0,
          tamanhos: item.tamanhos || {},
          subtotal: item.subtotal || 0,
          desconto: item.desconto || 0,
          filial: item.filial || "",
          embargue: item.embargue || "",
        })),
        total: prePedidoData.total || 0,
        observacoes: prePedidoData.observacoes || "",
        condicaoPagamento: prePedidoData.condicao_pagamento || "",
        numeroPedido: prePedidoData.id,
        vendedor: usuarioData
          ? {
              id: usuarioData.id,
              nome: usuarioData.nome,
              email: usuarioData.email,
              tipo: usuarioData.tipo,
              phone: usuarioData.phone || "Não informado",
            }
          : undefined,
        vendedor_nome: prePedidoData.usuario?.nome,
        vendedor_email: prePedidoData.usuario?.email,
        vendedor_telefone: prePedidoData.usuario?.phone,
        localTrabalho: prePedidoData.local_trabalho_ped || "",
      };

      await generatePDF(pedidoData, prePedidoData.id);
    } catch (error) {
      console.error("Erro ao gerar PDF:", error);
      Swal.fire("Erro", "Não foi possível gerar o PDF", "error");
    }
  };

  const handleViewPrePedido = (prePedido: PrePedido) => {
    setSelectedPrePedido(prePedido);
  };

  const formatStatus = (status: string, tipoCancelamento?: string) => {
    const statusMap: { [key: string]: string } = {
      rascunho: "Rascunho",
      confirmado: "Pré-Pedido Confirmado",
      convertido: "Pedido Confirmado",
      cancelado: tipoCancelamento
        ? `Cancelado (${getTipoCancelamento(tipoCancelamento)})`
        : "Cancelado",
    };
    return statusMap[status] || status;
  };

  const getTipoCancelamento = (tipo: string) => {
    const tipos: { [key: string]: string } = {
      arrependimento: "Arrependimento",
      defeito: "Defeito no produto",
      nao_entrega: "Não entrega",
      erro_pedido: "Erro no pedido",
      outro: "Outro motivo",
    };
    return tipos[tipo] || tipo;
  };

  const getStatusColor = (status: string) => {
    const colorMap: { [key: string]: string } = {
      rascunho: "bg-gray-100 text-gray-800",
      confirmado: "bg-blue-100 text-blue-800",
      convertido: "bg-green-100 text-green-800",
      cancelado: "bg-red-100 text-red-800",
    };
    return colorMap[status] || "bg-gray-100 text-gray-800";
  };

  const handleConfirmPrePedido = async (
  prePedido: PrePedido,
  tipoPedidoId?: string,
  justificativaTipo?: string,
) => {
  try {
    const confirmResult = await Swal.fire({
      title: "Confirmar Pedido",
      text: "Deseja confirmar este pré-pedido como pedido definitivo?",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Sim, confirmar",
      cancelButtonText: "Cancelar",
    });

    if (!confirmResult.isConfirmed) return;

    setLoading(true);

    const response = await fetch("/api/pedidos", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prePedidoId: prePedido.id,
        tipoPedidoId,
        justificativaTipo,
        naoBaixarEstoque: prePedido.nao_baixar_estoque || false,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      // Verificar se é erro de produtos inválidos
      if (data.produtosInvalidos && data.produtosInvalidos.length > 0) {
        let mensagem = "⚠️ Produtos inválidos encontrados:\n\n";
        data.produtosInvalidos.forEach((p: any, index: number) => {
          mensagem += `${index + 1}. ${p.titulo}\n   Motivo: ${p.motivo}\n\n`;
        });
        mensagem += "\nDeseja excluir este pré-pedido?";

        const result = await Swal.fire({
          title: "Produtos Inválidos",
          text: mensagem,
          icon: "error",
          showCancelButton: true,
          confirmButtonColor: "#d33",
          cancelButtonColor: "#3085d6",
          confirmButtonText: "Sim, excluir pré-pedido",
          cancelButtonText: "Manter",
        });

        if (result.isConfirmed) {
          await handleExcluirPrePedidoInvalido(prePedido.id);
        }
        return;
      }

      if (data.error === "Estoque insuficiente" && data.produto) {
        Swal.fire(
          "Estoque insuficiente",
          `Produto ${data.produto} possui apenas ${data.disponivel} unidades em estoque (solicitado: ${data.solicitado})`,
          "error",
        );
      } else {
        throw new Error(data.error || "Erro ao confirmar pedido");
      }
      return;
    }

    Swal.fire(
      "Sucesso!",
      data.message || "Pedido confirmado com sucesso!",
      "success",
    );

    // Recarregar listas
    await loadPedidos();
    await loadPrePedidos();

    // Fechar modal e mudar para aba de pedidos
    setSelectedPrePedido(null);
    setActiveTab("pedidos");
  } catch (error) {
    console.error("Erro ao confirmar pedido:", error);
    Swal.fire("Erro", "Não foi possível confirmar o pedido", "error");
  } finally {
    setLoading(false);
  }
};

  const handleDownloadPedidoPDF = async (pedido: Pedido) => {
    try {
      console.log("=== INICIANDO GERAÇÃO DE PDF PARA PEDIDO:", pedido.id);
      console.log("Origem do pedido:", pedido.origem_pedido);

      // Buscar dados completos do pedido
      const { data, error } = await supabase
        .from("pedidos")
        .select(
          `
        *,
        cliente:clientes(*),
        pedido_itens(
          *,
          produto:produtos(*)
        )
      `,
        )
        .eq("id", pedido.id)
        .single();

      if (error) {
        console.error("Erro ao buscar pedido:", error);
        throw error;
      }

      console.log("Dados do pedido encontrados:", data);

      // Verificar se o pedido tem itens
      if (!data.pedido_itens || data.pedido_itens.length === 0) {
        console.error("Pedido sem itens:", data);
        Swal.fire(
          "Erro",
          "Este pedido não possui itens para gerar o PDF",
          "error",
        );
        return;
      }

      // Processar itens do pedido
      const itensProcessados = data.pedido_itens.map((item: any) => {
        // Garantir que tamanhos seja um objeto
        let tamanhosObj = {};
        if (item.tamanhos && typeof item.tamanhos === "object") {
          tamanhosObj = item.tamanhos;
        } else if (item.tamanhos && typeof item.tamanhos === "string") {
          try {
            tamanhosObj = JSON.parse(item.tamanhos);
          } catch {
            tamanhosObj = {};
          }
        }

        return {
          produto: {
            id: item.produto?.id || "",
            titulo: item.produto?.titulo || "Produto sem nome",
            preco_prod: item.produto?.preco_prod || item.preco_unitario || 0,
            codigo: item.produto?.codigo || "",
            ncm: item.produto?.ncm || "",
            imagem_principal: item.produto?.imagem_principal || "",
          },
          quantidade: item.quantidade || 0,
          preco_unitario: item.preco_unitario || 0,
          tamanhos: tamanhosObj,
          subtotal: item.subtotal || 0,
          desconto: item.desconto || 0,
          filial: item.filial || "Matriz",
          embargue: item.embargue || "Verificar com o vendedor",
        };
      });

      // Buscar parcelas do pré-pedido (se houver)
      let parcelas: any[] = [];
      let saldoAnterior = 0;
      let valorProdutosNovos = data.total;

      if (data.pre_pedido_id) {
        const { data: prePedidoData } = await supabase
          .from("pre_pedidos")
          .select("saldo_pedido_anterior, valor_produtos_novos")
          .eq("id", data.pre_pedido_id)
          .single();

        if (prePedidoData) {
          saldoAnterior = prePedidoData.saldo_pedido_anterior || 0;
          valorProdutosNovos = prePedidoData.valor_produtos_novos || data.total;
        }

        const { data: parcelasData } = await supabase
          .from("pre_pedido_parcelas")
          .select("*")
          .eq("pre_pedido_id", data.pre_pedido_id)
          .order("numero_parcela", { ascending: true });

        parcelas = parcelasData || [];
      }

      // Preparar dados para o PDF
      const pdfData = {
        cliente: data.cliente,
        itens: itensProcessados,
        total: data.total,
        observacoes: data.observacoes || "",
        condicaoPagamento: data.condicao_pagamento || "À vista",
        numeroPedido: data.id.slice(-8),
        vendedor_nome: data.vendedor_nome || "",
        vendedor_email: data.vendedor_email || "",
        vendedor_telefone: data.vendedor_telefone || "",
        localTrabalho:
          data.local_trabalho_ped || data.cliente?.local_trabalho || "",
        // Campos para ecommerce
        origem_pedido: data.origem_pedido || "dashboard",
        tipo_checkout: data.tipo_checkout,
        frete_valor: data.frete_valor || 0,
        cep_entrega: data.cep_entrega,
        opcao_frete: data.opcao_frete,
        prazo_entrega: data.prazo_entrega,
        payment_method: data.payment_method,
        installments: data.installments || 1,
        // Dados de parcelamento
        parcelas: parcelas,
        saldoPedidoAnterior: saldoAnterior,
        valorProdutosNovos: valorProdutosNovos,
        pedidoAnteriorId: data.pre_pedido_id,
      };

      console.log("Dados preparados para PDF:", pdfData);

      // Chamar a função de geração do PDF
      await generatePedidoPDF(pdfData, data.id);

      console.log("PDF gerado com sucesso!");
    } catch (error) {
      console.error("Erro ao gerar PDF do pedido:", error);
      Swal.fire(
        "Erro",
        "Não foi possível gerar o PDF do pedido: " +
          (error instanceof Error ? error.message : "Erro desconhecido"),
        "error",
      );
    }
  };

  const handleCancelPrePedido = async (prePedido: PrePedido) => {
    try {
      const { value: motivo } = await Swal.fire({
        title: "Cancelar Pré-Pedido",
        input: "text",
        inputLabel: "Motivo do cancelamento",
        inputPlaceholder: "Digite o motivo do cancelamento",
        showCancelButton: true,
        confirmButtonText: "Confirmar cancelamento",
        cancelButtonText: "Manter pré-pedido",
        inputValidator: (value) => {
          if (!value) {
            return "Por favor, informe o motivo do cancelamento";
          }
        },
      });

      if (!motivo) return;

      const { error } = await supabase
        .from("pre_pedidos")
        .update({
          status: "cancelado",
          cancelado_em: getBrasiliaISOString(),
          cancelado_por: user?.id,
          motivo_cancelamento: motivo,
        })
        .eq("id", prePedido.id);

      if (error) throw error;

      Swal.fire("Cancelado!", "Pré-pedido cancelado com sucesso.", "success");
      loadPrePedidos();
      setSelectedPrePedido(null);
    } catch (error) {
      console.error("Erro ao cancelar pré-pedido:", error);
      Swal.fire("Erro", "Não foi possível cancelar o pré-pedido", "error");
    }
  };

  const getClienteName = (cliente: PrePedido["cliente"]) => {
    if (!cliente) return "Cliente não encontrado";

    if (cliente.tipo_cliente === "juridica") {
      return (
        cliente.razao_social || cliente.nome_fantasia || "Empresa sem nome"
      );
    } else {
      return (
        `${cliente.nome || ""} ${cliente.sobrenome || ""}`.trim() ||
        "Cliente sem nome"
      );
    }
  };

  const getClienteDocument = (cliente: PrePedido["cliente"]) => {
    if (!cliente) return "Documento não informado";

    if (cliente.tipo_cliente === "juridica") {
      return cliente.cnpj || "CNPJ não informado";
    } else {
      return cliente.cpf || "CPF não informado";
    }
  };

  const handleSalvarEdicaoPedido = async (pedidoData: {
    itens: ItemPedido[];
    observacoes: string;
    condicaoPagamento: string;
    total: number;
  }) => {
    try {
      console.log("=== INICIANDO SALVAMENTO DE EDIÇÃO ===");
      console.log("Pedido em edição:", pedidoEditando);
      setLoading(true);

      if (!pedidoEditando) {
        console.error("Nenhum pedido em edição");
        return;
      }

      const isPrePedido =
        pedidoEditando.status === "rascunho" ||
        pedidoEditando.status === "confirmado";

      console.log("Status do pedido:", pedidoEditando.status);
      console.log(
        "Tipo do pedido:",
        isPrePedido ? "Pré-pedido" : "Pedido normal",
      );

      let pedidoRealId = pedidoEditando.id;
      let pedidoReal = pedidoEditando;

      if (!isPrePedido) {
        console.log("Buscando pedido real para pré-pedido:", pedidoEditando.id);

        const { data: pedidoRealData, error } = await supabase
          .from("pedidos")
          .select(
            `
          *,
          pedido_itens (
            id,
            produto_id,
            quantidade,
            preco_unitario,
            subtotal,
            desconto,
            tamanhos,
            filial,
            embargue,
            produto:produtos (
              id,
              titulo,
              preco_prod,
              modelo_prod,
              ncm
            )
          )
        `,
          )
          .eq("pre_pedido_id", pedidoEditando.id)
          .single();

        if (error) {
          console.error("Erro ao buscar pedido real:", error);
          Swal.fire(
            "Erro",
            "Não foi possível encontrar o pedido correspondente",
            "error",
          );
          setLoading(false);
          return;
        }

        if (!pedidoRealData) {
          console.error(
            "Pedido real não encontrado para pré-pedido:",
            pedidoEditando.id,
          );
          Swal.fire("Erro", "Pedido não encontrado na base de dados", "error");
          setLoading(false);
          return;
        }

        pedidoRealId = pedidoRealData.id;
        pedidoReal = pedidoRealData as Pedido;
        console.log("Pedido real encontrado:", pedidoRealId);
      }

      const itensAntigos = isPrePedido
        ? (pedidoReal as PrePedido).itens || []
        : (pedidoReal as Pedido).pedido_itens || [];

      console.log("Itens antigos:", itensAntigos.length);
      console.log("Itens novos:", pedidoData.itens.length);

      if (!isPrePedido) {
        console.log(
          "Chamando ajuste de estoque para pedido normal:",
          pedidoRealId,
        );
        await ajustarEstoquePedido(
          itensAntigos,
          pedidoData.itens,
          pedidoRealId,
        );
        console.log("Ajuste de estoque concluído");
      }

      if (isPrePedido) {
        console.log("Atualizando pré-pedido:", pedidoRealId);

        const { error: errorPedido } = await supabase
          .from("pre_pedidos")
          .update({
            itens: pedidoData.itens,
            observacoes: pedidoData.observacoes,
            condicao_pagamento: pedidoData.condicaoPagamento,
            total: pedidoData.total,
            updated_at: getBrasiliaISOString(),
          })
          .eq("id", pedidoRealId);

        if (errorPedido) throw errorPedido;
      } else {
        console.log("Atualizando pedido normal:", pedidoRealId);

        const { error: errorPedido } = await supabase
          .from("pedidos")
          .update({
            observacoes: pedidoData.observacoes,
            condicao_pagamento: pedidoData.condicaoPagamento,
            total: pedidoData.total,
            updated_at: getBrasiliaISOString(),
          })
          .eq("id", pedidoRealId);

        if (errorPedido) throw errorPedido;

        console.log("🗑️ Tentando deletar itens do pedido:", pedidoRealId);

        const { error: errorDelete, count: deleteCount } = await supabase
          .from("pedido_itens")
          .delete()
          .eq("pedido_id", pedidoRealId)
          .select();

        console.log("❓ Resultado do delete:", {
          error: errorDelete,
          deletedCount: deleteCount,
        });

        if (errorDelete) throw errorDelete;

        const itensParaInserir = pedidoData.itens.map((item) => ({
          pedido_id: pedidoRealId,
          produto_id: item.produto.id,
          quantidade: item.quantidade,
          preco_unitario: item.preco_unitario,
          subtotal: item.subtotal,
          desconto: item.desconto || 0,
          tamanhos: item.tamanhos || {},
          filial: item.filial || "Matriz",
          embargue: item.embargue || " dias",
        }));

        const { error: errorInsert } = await supabase
          .from("pedido_itens")
          .insert(itensParaInserir);

        if (errorInsert) throw errorInsert;
      }

      Swal.fire("Sucesso", "Pedido atualizado com sucesso", "success");
      setShowEditarPedidoModal(false);
      setPedidoEditando(null);
      loadPedidos();
      loadPrePedidos();
    } catch (error) {
      console.error("Erro ao editar pedido:", error);
      Swal.fire(
        "Erro",
        "Não foi possível salvar as alterações do pedido",
        "error",
      );
    } finally {
      setLoading(false);
    }
  };

  const ajustarEstoquePedido = async (
    itensAntigos: ItemPedido[],
    itensNovos: ItemPedido[],
    pedidoId: string,
  ) => {
    try {
      console.log("=== INICIANDO AJUSTE DE ESTOQUE ===");
      console.log("Pedido ID:", pedidoId);

      const itensAntigosFormatados: ItemPedido[] = itensAntigos.map((item) => {
        if (item.produto && typeof item.produto === "object") {
          return item as ItemPedido;
        } else {
          return {
            produto: item.produto || { id: "" },
            quantidade: item.quantidade,
            preco_unitario: item.preco_unitario,
            tamanhos: item.tamanhos || {},
            subtotal: item.subtotal,
            desconto: item.desconto || 0,
            filial: item.filial || "Matriz",
            embargue: item.embargue || " dias",
          } as ItemPedido;
        }
      });

      const itensParaAjustar: {
        produto_id: string;
        diferencaQuantidade: number;
        item: ItemPedido;
      }[] = [];

      itensAntigosFormatados.forEach((itemAntigo) => {
        const itemNovo = itensNovos.find(
          (item) => item.produto.id === itemAntigo.produto.id,
        );

        if (itemNovo) {
          const diferenca = itemNovo.quantidade - itemAntigo.quantidade;
          if (diferenca !== 0) {
            itensParaAjustar.push({
              produto_id: itemAntigo.produto.id,
              diferencaQuantidade: diferenca,
              item: itemNovo,
            });
          }
        } else {
          itensParaAjustar.push({
            produto_id: itemAntigo.produto.id,
            diferencaQuantidade: -itemAntigo.quantidade,
            item: itemAntigo,
          });
        }
      });

      itensNovos.forEach((itemNovo) => {
        const itemAntigo = itensAntigosFormatados.find(
          (item) => item.produto.id === itemNovo.produto.id,
        );
        if (!itemAntigo) {
          itensParaAjustar.push({
            produto_id: itemNovo.produto.id,
            diferencaQuantidade: itemNovo.quantidade,
            item: itemNovo,
          });
        }
      });

      console.log("Itens para ajustar:", itensParaAjustar);

      for (const ajuste of itensParaAjustar) {
        const { produto_id, diferencaQuantidade, item } = ajuste;

        console.log(
          `Processando produto ${produto_id}, diferença: ${diferencaQuantidade}`,
        );

        const { data: produto, error: produtoError } = await supabase
          .from("produtos")
          .select("estoque, titulo")
          .eq("id", produto_id)
          .single();

        if (produtoError) {
          console.error("Erro ao buscar produto:", produtoError);
          continue;
        }

        const novoEstoque = (produto.estoque || 0) - diferencaQuantidade;

        console.log(
          `Produto: ${produto.titulo}, Estoque atual: ${produto.estoque}, Novo estoque: ${novoEstoque}`,
        );

        if (novoEstoque < 0) {
          throw new Error(
            `Estoque insuficiente para ${produto.titulo}. Estoque atual: ${
              produto.estoque
            }, necessário: ${Math.abs(diferencaQuantidade)}`,
          );
        }

        const { error: updateError } = await supabase
          .from("produtos")
          .update({
            estoque: novoEstoque,
            updated_at: getBrasiliaISOString(),
          })
          .eq("id", produto_id);

        if (updateError) {
          console.error("Erro ao atualizar estoque:", updateError);
          throw updateError;
        }

        const tipoAjuste = diferencaQuantidade > 0 ? "saida" : "entrada";
        const quantidadeAbsoluta = Math.abs(diferencaQuantidade);

        const { error: baixaError } = await supabase
          .from("baixas_estoque")
          .insert({
            produto_id: produto_id,
            quantidade: quantidadeAbsoluta,
            motivo: "ajuste_pedido",
            preco_unitario: item.preco_unitario,
            data_baixa: getBrasiliaISOString(),
            usuario_id: user?.id,
            observacao: `Ajuste pedido ${pedidoId} - ${produto.titulo}`,
            pedido_id: pedidoId,
            tipo_ajuste: tipoAjuste,
          });

        if (baixaError) {
          console.error("Erro ao registrar baixa:", baixaError);
          throw baixaError;
        }

        console.log(`✅ Estoque ajustado para ${produto.titulo}`);
      }

      console.log("=== AJUSTE DE ESTOQUE CONCLUÍDO ===");
    } catch (error) {
      console.error("Erro no ajuste de estoque:", error);
      throw error;
    }
  };

  const handleEmitirNFe = async (pedido: Pedido) => {
    setSelectedOrderForNFe(pedido);
    setShowNFeModal(true);
  };

  const handleExcluirPrePedidoInvalido = async (prePedidoId: string) => {
  try {
    const result = await Swal.fire({
      title: "Excluir Pré-Pedido?",
      text: "Este pré-pedido contém produtos que não existem mais ou estão desativados. Deseja excluí-lo?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: "Sim, excluir",
      cancelButtonText: "Cancelar",
    });

    if (!result.isConfirmed) return;

    const { error } = await supabase
      .from("pre_pedidos")
      .delete()
      .eq("id", prePedidoId);

    if (error) throw error;

    Swal.fire("Excluído!", "Pré-pedido excluído com sucesso.", "success");
    loadPrePedidos();
    setSelectedPrePedido(null);
  } catch (error) {
    console.error("Erro ao excluir pré-pedido:", error);
    Swal.fire("Erro", "Não foi possível excluir o pré-pedido", "error");
  }
};

  // Função para baixar DANFE
  const handleDownloadNFe = async (pedido: Pedido) => {
    if (!pedido.nfe_url) {
      Swal.fire("Erro", "DANFE não disponível para download", "error");
      return;
    }

    try {
      setNfeLoading(true);

      // Se for uma URL, abrir em nova aba ou fazer download
      if (pedido.nfe_url.startsWith("http")) {
        window.open(pedido.nfe_url, "_blank");
      } else {
        // Se for um blob/base64, criar link para download
        const response = await fetch(pedido.nfe_url);
        if (!response.ok) throw new Error("Falha ao baixar DANFE");
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.style.display = "none";
        a.href = url;
        a.download = `DANFE-${pedido.id}.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }
    } catch (error) {
      console.error("Erro ao baixar DANFE:", error);
      Swal.fire("Erro", "Não foi possível baixar a DANFE", "error");
    } finally {
      setNfeLoading(false);
    }
  };

  // Filtros e paginação para pedidos
  const filteredPedidos = pedidos.filter((pedido) => {
    const matchesStatus =
      statusFilter === "all" || pedido.status === statusFilter;
    const matchesSearch = searchTerm
      ? pedido.cliente?.razao_social
          ?.toLowerCase()
          .includes(searchTerm.toLowerCase()) ||
        pedido.cliente?.nome_fantasia
          ?.toLowerCase()
          .includes(searchTerm.toLowerCase()) ||
        pedido.cliente?.nome
          ?.toLowerCase()
          .includes(searchTerm.toLowerCase()) ||
        pedido.cliente?.sobrenome
          ?.toLowerCase()
          .includes(searchTerm.toLowerCase()) ||
        pedido.id.toLowerCase().includes(searchTerm.toLowerCase())
      : true;
    return matchesStatus && matchesSearch;
  });

  const totalPedidosPages = Math.ceil(filteredPedidos.length / itemsPerPage);
  const currentPedidos = filteredPedidos.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage,
  );

  // Filtros e paginação para pré-pedidos
  const filteredPrePedidos = prePedidos.filter((prePedido) => {
    // Não mostrar pré-pedidos convertidos na lista de pré-pedidos
    if (prePedido.status === "convertido") return false;

    const matchesStatus =
      statusFilter === "all" || prePedido.status === statusFilter;
    const matchesSearch = searchTerm
      ? getClienteName(prePedido.cliente)
          .toLowerCase()
          .includes(searchTerm.toLowerCase()) ||
        prePedido.id.toLowerCase().includes(searchTerm.toLowerCase())
      : true;
    return matchesStatus && matchesSearch;
  });

  const totalPrePedidosPages = Math.ceil(
    filteredPrePedidos.length / itemsPerPage,
  );

  const currentPrePedidos = filteredPrePedidos.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage,
  );

  // Resetar página quando mudar de aba
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-3 sm:p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            Gestão de Pedidos
          </h1>
          <p className="text-gray-600 mt-2">
            Gerencie todos os pedidos e pré-pedidos do sistema
          </p>
        </div>

        {/* Abas */}
        <div className="mb-6">
          <div className="border-b border-gray-200">
            <nav className="-mb-px flex gap-4 overflow-x-auto sm:gap-8">
              <button
                onClick={() => setActiveTab("pedidos")}
                className={`whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === "pedidos"
                    ? "border-blue-500 text-blue-600"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-0"
                }`}
              >
                Pedidos Confirmados
                <span className="ml-2 bg-gray-100 text-gray-900 py-0.5 px-2 rounded-full text-xs">
                  {pedidos.length}
                </span>
              </button>
              <button
                onClick={() => setActiveTab("pre-pedidos")}
                className={`whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === "pre-pedidos"
                    ? "border-blue-500 text-blue-600"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-0"
                }`}
              >
                Pré-Pedidos
                <span className="ml-2 bg-gray-100 text-gray-900 py-0.5 px-2 rounded-full text-xs">
                  {prePedidos.filter((pp) => pp.status !== "convertido").length}{" "}
                  {/* ← CORREÇÃO AQUI */}
                </span>
              </button>
            </nav>
          </div>
        </div>

        {/* Barra de ferramentas */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3 sm:p-4 mb-6">
          <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
            <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
              <div className="relative flex-1 sm:flex-none">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <input
                  type="text"
                  placeholder={`Buscar ${
                    activeTab === "pedidos" ? "pedidos" : "pré-pedidos"
                  }...`}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 pr-4 py-2 border border-gray-0 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 w-full sm:w-64"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-4 py-2 border border-gray-0 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 w-full sm:w-auto"
              >
                <option value="all">Todos os status</option>
                {activeTab === "pedidos" ? (
                  <>
                    <option value="pendente">Pendente</option>
                    <option value="confirmado">Confirmado</option>
                    <option value="cancelado">Cancelado</option>
                  </>
                ) : (
                  <>
                    <option value="rascunho">Rascunho</option>
                    <option value="confirmado">Confirmado</option>
                    <option value="convertido">Convertido</option>
                    <option value="cancelado">Cancelado</option>
                  </>
                )}
              </select>
            </div>
            <button
              onClick={() => setShowPrePedidoModal(true)}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors duration-200 font-medium w-full sm:w-auto"
            >
              Novo Pré-Pedido
            </button>
          </div>
        </div>

        {/* Conteúdo das abas */}
        {activeTab === "pedidos" && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
            {loading ? (
              <PedidosTableSkeleton />
            ) : currentPedidos.length === 0 ? (
              <div className="text-center py-12">
                <FileText className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-2 text-sm font-medium text-gray-900">
                  Nenhum pedido encontrado
                </h3>
                <p className="mt-1 text-sm text-gray-500">
                  {searchTerm || statusFilter !== "all"
                    ? "Tente ajustar os filtros de busca"
                    : "Comece criando um novo pré-pedido"}
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-visible lg:overflow-x-auto">
                  <table className="block min-w-full divide-y divide-gray-200 lg:table">
                    <thead className="hidden bg-gray-50 lg:table-header-group">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Pedido
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Cliente
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Total
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Horário
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Data
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          NF-e
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Ações
                        </th>
                      </tr>
                    </thead>
                    <tbody className="block divide-y-0 bg-white p-3 lg:table-row-group lg:divide-y lg:p-0">
                      {currentPedidos.map((pedido) => (
                        <tr
                          key={pedido.id}
                          className="mb-3 block rounded-lg border border-gray-200 bg-white p-3 shadow-sm lg:mb-0 lg:table-row lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none"
                        >
                          <ResponsiveTableCell
                            label="Pedido"
                            valueClassName="font-medium text-gray-900 lg:whitespace-nowrap"
                          >
                            {pedido.id.slice(-8)}
                          </ResponsiveTableCell>
                          <ResponsiveTableCell
                            label="Cliente"
                            valueClassName="text-gray-900"
                          >
                            {pedido.cliente?.razao_social ||
                              pedido.cliente?.nome_fantasia ||
                              `${pedido.cliente?.nome || ""} ${
                                pedido.cliente?.sobrenome || ""
                              }`.trim() ||
                              "Cliente não encontrado"}
                          </ResponsiveTableCell>
                          <ResponsiveTableCell
                            label="Total"
                            valueClassName="text-gray-900 lg:whitespace-nowrap"
                          >
                            R$ {pedido.total.toFixed(2)}
                          </ResponsiveTableCell>
                          <ResponsiveTableCell label="Status">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                pedido.status === "pago" ||
                                pedido.status === "autorizado" ||
                                pedido.status === "confirmado"
                                  ? "bg-green-100 text-green-800"
                                  : pedido.status === "pendente" ||
                                      pedido.status === "processando" ||
                                      pedido.status === "em_mediacao"
                                    ? "bg-yellow-100 text-yellow-800"
                                    : pedido.status === "cancelado" ||
                                        pedido.status === "recusado" ||
                                        pedido.status === "reembolsado" ||
                                        pedido.status === "estornado"
                                      ? "bg-red-100 text-red-800"
                                      : "bg-gray-100 text-gray-800"
                              }`}
                            >
                              {pedido.status === "pago"
                                ? "Pago"
                                : pedido.status === "autorizado"
                                  ? "Autorizado"
                                  : pedido.status === "confirmado"
                                    ? "Confirmado"
                                    : pedido.status === "pendente"
                                      ? "Pendente"
                                      : pedido.status === "processando"
                                        ? "Processando"
                                        : pedido.status === "em_mediacao"
                                          ? "Em Mediação"
                                          : pedido.status === "cancelado"
                                            ? "Cancelado"
                                            : pedido.status === "recusado"
                                              ? "Recusado"
                                              : pedido.status === "reembolsado"
                                                ? "Reembolsado"
                                                : pedido.status === "estornado"
                                                  ? "Estornado"
                                                  : pedido.status}
                            </span>
                          </ResponsiveTableCell>
                          <ResponsiveTableCell
                            label="Horário"
                            valueClassName="text-gray-900 lg:whitespace-nowrap"
                          >
                            {formatBrasiliaTime(pedido.created_at)}
                          </ResponsiveTableCell>
                          <ResponsiveTableCell
                            label="Data"
                            valueClassName="text-gray-900 lg:whitespace-nowrap"
                          >
                            {formatBrasiliaDate(pedido.data_pedido)}
                          </ResponsiveTableCell>
                          <ResponsiveTableCell label="NF-e">
                            {/* Passar status como string vazia se for undefined */}
                            <NFeStatusBadge
                              status={pedido.nfe_status || "pending"}
                            />
                          </ResponsiveTableCell>
                          <ResponsiveTableCell
                            label="Ações"
                            valueClassName="flex flex-wrap justify-end gap-2 lg:justify-start"
                          >
                            {/* Botão de visualização para pedidos do E-commerce */}
                            {pedido.origem_pedido === "ecommerce" && (
                              <button
                                onClick={() =>
                                  setPedidoParaVisualizar(pedido.id)
                                }
                                className="rounded-md p-2 text-blue-600 hover:bg-blue-50 hover:text-blue-900 lg:p-0 lg:hover:bg-transparent"
                                title="Visualizar Pedido (E-commerce)"
                              >
                                <Eye className="h-4 w-4" />
                              </button>
                            )}

                            {/* Botão de visualização para pedidos originados de pré-pedido (Dashboard) */}
                            {pedido.pre_pedido_id && (
                              <button
                                onClick={() => {
                                  const prePedidoCorrespondente =
                                    prePedidos.find(
                                      (pp) => pp.id === pedido.pre_pedido_id,
                                    );
                                  if (prePedidoCorrespondente) {
                                    setSelectedPrePedido(
                                      prePedidoCorrespondente,
                                    );
                                  } else {
                                    // Fallback: tentar buscar o pré-pedido se não estiver na lista
                                    const fetchPrePedido = async () => {
                                      const { data } = await supabase
                                        .from("pre_pedidos")
                                        .select("*")
                                        .eq("id", pedido.pre_pedido_id)
                                        .single();
                                      if (data) {
                                        setSelectedPrePedido(data as PrePedido);
                                      }
                                    };
                                    fetchPrePedido();
                                  }
                                }}
                                className="rounded-md p-2 text-blue-600 hover:bg-blue-50 hover:text-blue-900 lg:p-0 lg:hover:bg-transparent"
                                title="Visualizar Pré-Pedido (Dashboard)"
                              >
                                <Eye className="h-4 w-4" />
                              </button>
                            )}

                            {/* Se o pedido não tiver origem definida e não tiver pré-pedido, mostrar ambos ou apenas um fallback */}
                            {!pedido.origem_pedido && !pedido.pre_pedido_id && (
                              <button
                                onClick={() => {
                                  const prePedidoCorrespondente =
                                    prePedidos.find(
                                      (pp) => pp.id === pedido.pre_pedido_id,
                                    );
                                  if (prePedidoCorrespondente) {
                                    setSelectedPrePedido(
                                      prePedidoCorrespondente,
                                    );
                                  }
                                }}
                                className="rounded-md p-2 text-blue-600 hover:bg-blue-50 hover:text-blue-900 lg:p-0 lg:hover:bg-transparent"
                                title="Visualizar"
                              >
                                <Eye className="h-4 w-4" />
                              </button>
                            )}

                            <button
                              onClick={() => handleAcoesPosVenda(pedido)}
                              className="rounded-md p-2 text-orange-600 hover:bg-orange-50 hover:text-orange-900 lg:p-0 lg:hover:bg-transparent"
                              title="Ações Pós-Venda"
                            >
                              <RefreshCw className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDownloadPedidoPDF(pedido)}
                              className="rounded-md p-2 text-green-600 hover:bg-green-50 hover:text-green-900 lg:p-0 lg:hover:bg-transparent"
                              title="Baixar PDF do Pedido"
                            >
                              <Download className="h-4 w-4" />
                            </button>

                            {pedido.nfe_status === "pendente" && (
                              <button
                                onClick={() => handleEmitirNFe(pedido)}
                                className="rounded-md p-2 text-indigo-600 hover:bg-indigo-50 hover:text-indigo-900 lg:p-0 lg:hover:bg-transparent"
                                disabled={nfeLoading}
                                title="Emitir NF"
                              >
                                {nfeLoading ? (
                                  "Emitindo..."
                                ) : (
                                  <FileText className="h-4 w-4" />
                                )}
                              </button>
                            )}

                            {pedido.nfe_status === "autorizada" && (
                              <button
                                onClick={() => handleDownloadNFe(pedido)}
                                className="rounded-md p-2 text-green-600 hover:bg-green-50 hover:text-green-900 lg:p-0 lg:hover:bg-transparent"
                                disabled={nfeLoading}
                                title="Baixar DANFE"
                              >
                                {nfeLoading ? (
                                  "Baixando..."
                                ) : (
                                  <Download className="h-4 w-4" />
                                )}
                              </button>
                            )}

                            {pedido.nfe_status === "rejeitada" && (
                              <button
                                onClick={() => handleEmitirNFe(pedido)}
                                className="rounded-md p-2 text-orange-600 hover:bg-orange-50 hover:text-orange-900 lg:p-0 lg:hover:bg-transparent"
                                title="Reemitir NF (rejeitada)"
                              >
                                <RefreshCw className="h-4 w-4" />
                              </button>
                            )}

                            {pedido.nfe_status === "cancelada" && (
                              <button
                                onClick={() => handleEmitirNFe(pedido)}
                                className="rounded-md p-2 text-blue-600 hover:bg-blue-50 hover:text-blue-900 lg:p-0 lg:hover:bg-transparent"
                                title="Nova emissão (cancelada)"
                              >
                                <FileText className="h-4 w-4" />
                              </button>
                            )}
                          </ResponsiveTableCell>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Paginação para pedidos */}
                {totalPedidosPages > 1 && (
                  <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
                    <div className="flex justify-between items-center w-full">
                      <button
                        onClick={() =>
                          setCurrentPage((prev) => Math.max(prev - 1, 1))
                        }
                        disabled={currentPage === 1}
                        className="relative inline-flex items-center px-4 py-2 border border-gray-0 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Anterior
                      </button>
                      <span className="text-sm text-gray-700">
                        Página{" "}
                        <span className="font-medium">{currentPage}</span> de{" "}
                        <span className="font-medium">{totalPedidosPages}</span>
                      </span>
                      <button
                        onClick={() =>
                          setCurrentPage((prev) =>
                            Math.min(prev + 1, totalPedidosPages),
                          )
                        }
                        disabled={currentPage === totalPedidosPages}
                        className="relative inline-flex items-center px-4 py-2 border border-gray-0 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Próxima
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {activeTab === "pre-pedidos" && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
            {loading ? (
              <PedidosTableSkeleton />
            ) : currentPrePedidos.length === 0 ? (
              <div className="text-center py-12">
                <FileText className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-2 text-sm font-medium text-gray-900">
                  Nenhum pré-pedido encontrado
                </h3>
                <p className="mt-1 text-sm text-gray-500">
                  {searchTerm || statusFilter !== "all"
                    ? "Tente ajustar os filtros de busca"
                    : "Comece criando um novo pré-pedido"}
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-visible lg:overflow-x-auto">
                  <table className="block min-w-full divide-y divide-gray-200 lg:table">
                    <thead className="hidden bg-gray-50 lg:table-header-group">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Pré-Pedido
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Cliente
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Documento
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Total
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Data
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Ações
                        </th>
                      </tr>
                    </thead>
                    <tbody className="block divide-y-0 bg-white p-3 lg:table-row-group lg:divide-y lg:p-0">
                      {currentPrePedidos.map((prePedido) => (
                        <tr
                          key={prePedido.id}
                          className="mb-3 block rounded-lg border border-gray-200 bg-white p-3 shadow-sm lg:mb-0 lg:table-row lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none"
                        >
                          <ResponsiveTableCell
                            label="Pré-Pedido"
                            valueClassName="font-medium text-gray-900 lg:whitespace-nowrap"
                          >
                            {prePedido.id.slice(-8)}
                          </ResponsiveTableCell>
                          <ResponsiveTableCell
                            label="Cliente"
                            valueClassName="text-gray-900"
                          >
                            {getClienteName(prePedido.cliente)}
                          </ResponsiveTableCell>
                          <ResponsiveTableCell
                            label="Documento"
                            valueClassName="text-gray-500 lg:whitespace-nowrap"
                          >
                            {getClienteDocument(prePedido.cliente)}
                          </ResponsiveTableCell>
                          <ResponsiveTableCell
                            label="Total"
                            valueClassName="text-gray-900 lg:whitespace-nowrap"
                          >
                            R$ {prePedido.total.toFixed(2)}
                          </ResponsiveTableCell>
                          <ResponsiveTableCell label="Status">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(
                                prePedido.status,
                              )}`}
                            >
                              {formatStatus(
                                prePedido.status,
                                prePedido.tipo_cancelamento,
                              )}
                            </span>
                          </ResponsiveTableCell>
                          <ResponsiveTableCell
                            label="Data"
                            valueClassName="text-gray-900 lg:whitespace-nowrap"
                          >
                            {new Date(prePedido.created_at).toLocaleDateString(
                              "pt-BR",
                            )}
                          </ResponsiveTableCell>
                          <ResponsiveTableCell
                            label="Ações"
                            valueClassName="flex flex-wrap justify-end gap-2 lg:justify-start"
                          >
                            <button
                              onClick={() => handleViewPrePedido(prePedido)}
                              className="rounded-md p-2 text-blue-600 hover:bg-blue-50 hover:text-blue-900 lg:p-0 lg:hover:bg-transparent"
                              aria-label="Visualizar pré-pedido"
                              title="Visualizar pré-pedido"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDownloadPDF(prePedido)}
                              className="rounded-md p-2 text-green-600 hover:bg-green-50 hover:text-green-900 lg:p-0 lg:hover:bg-transparent"
                              aria-label="Baixar PDF do pré-pedido"
                              title="Baixar PDF do pré-pedido"
                            >
                              <Download className="h-4 w-4" />
                            </button>
                            {prePedido.status === "confirmado" && (
                              <button
                                onClick={() =>
                                  handleConfirmPrePedido(prePedido)
                                }
                                className="rounded-md p-2 text-purple-600 hover:bg-purple-50 hover:text-purple-900 lg:p-0 lg:hover:bg-transparent"
                              >
                                Confirmar
                              </button>
                            )}
                            {prePedido.status === "rascunho" && (
                              <>
                                <button
                                  onClick={() =>
                                    handleEditarPrePedido(prePedido)
                                  }
                                  className="rounded-md p-2 text-yellow-600 hover:bg-yellow-50 hover:text-yellow-900 lg:p-0 lg:hover:bg-transparent"
                                  aria-label="Editar pré-pedido"
                                  title="Editar pré-pedido"
                                >
                                  <Edit className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() =>
                                    handleCancelPrePedido(prePedido)
                                  }
                                  className="rounded-md p-2 text-red-600 hover:bg-red-50 hover:text-red-900 lg:p-0 lg:hover:bg-transparent"
                                  aria-label="Cancelar pré-pedido"
                                  title="Cancelar pré-pedido"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </>
                            )}
                          </ResponsiveTableCell>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Paginação para pré-pedidos */}
                {totalPrePedidosPages > 1 && (
                  <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
                    <div className="flex justify-between items-center w-full">
                      <button
                        onClick={() =>
                          setCurrentPage((prev) => Math.max(prev - 1, 1))
                        }
                        disabled={currentPage === 1}
                        className="relative inline-flex items-center px-4 py-2 border border-gray-0 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Anterior
                      </button>
                      <span className="text-sm text-gray-700">
                        Página{" "}
                        <span className="font-medium">{currentPage}</span> de{" "}
                        <span className="font-medium">
                          {totalPrePedidosPages}
                        </span>
                      </span>
                      <button
                        onClick={() =>
                          setCurrentPage((prev) =>
                            Math.min(prev + 1, totalPrePedidosPages),
                          )
                        }
                        disabled={currentPage === totalPrePedidosPages}
                        className="relative inline-flex items-center px-4 py-2 border border-gray-0 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Próxima
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Modal de Pré-Pedido */}
        {showPrePedidoModal && (
          <PrePedidoModal
            isOpen={showPrePedidoModal}
            onClose={() => setShowPrePedidoModal(false)}
            onSave={handleSavePrePedido}
            usuarios={usuarios}
            usuarioSelecionado={usuarioSelecionado}
            onUsuarioChange={setUsuarioSelecionado}
          />
        )}

        {/* Modal de Visualização */}
        {selectedPrePedido && (
          <PrePedidoPreview
            isOpen={true}
            cliente={selectedPrePedido.cliente}
            itens={selectedPrePedido.itens}
            total={selectedPrePedido.total}
            observacoes={selectedPrePedido.observacoes}
            condicaoPagamento={selectedPrePedido.condicao_pagamento}
            status={selectedPrePedido.status}
            onClose={() => setSelectedPrePedido(null)}
            onConfirm={(tipoPedidoId: string, justificativaTipo: string) => {
              handleConfirmPrePedido(
                selectedPrePedido,
                tipoPedidoId,
                justificativaTipo,
              );
            }}
            onCancel={
              selectedPrePedido.status === "rascunho"
                ? () => {
                    handleCancelPrePedido(selectedPrePedido);
                  }
                : () => {}
            }
            onEdit={
              selectedPrePedido.status !== "convertido"
                ? () => {
                    handleEditarPrePedido(selectedPrePedido);
                  }
                : () => {}
            }
          />
        )}
        {/* Modal de Edição */}
        {showEditarPedidoModal && pedidoEditando && (
          <EditarPedidoModal
            isOpen={showEditarPedidoModal}
            onClose={() => {
              setShowEditarPedidoModal(false);
              setPedidoEditando(null);
            }}
            pedido={pedidoEditando}
            onSave={handleSalvarEdicaoPedido}
          />
        )}

        {/* Modal de Ações Pós-Venda */}
        {showAcoesModal && selectedOrderForActions && (
          <AcoesPedidoModal
            isOpen={showAcoesModal}
            onClose={() => {
              setShowAcoesModal(false);
              setSelectedOrderForActions(null);
            }}
            pedido={selectedOrderForActions}
            onActionComplete={() => {
              loadPedidos();
              setShowAcoesModal(false);
              setSelectedOrderForActions(null);
            }}
          />
        )}
        {pedidoParaVisualizar && (
          <VisualizarPedidoModal
            isOpen={!!pedidoParaVisualizar}
            onClose={() => setPedidoParaVisualizar(null)}
            pedidoId={pedidoParaVisualizar}
          />
        )}
        {/* Modal de Emissão de NF */}
        {/* {showNFeModal && selectedOrderForNFe && (
          <EmissaoNFModal
            isOpen={showNFeModal}
            onClose={() => {
              setShowNFeModal(false);
              setSelectedOrderForNFe(null);
            }}
            pedido={selectedOrderForNFe}
            onNFeEmitted={() => {
              loadPedidos();
              setShowNFeModal(false);
              setSelectedOrderForNFe(null);
            }}
          />
        )} */}
      </div>
    </div>
  );
}