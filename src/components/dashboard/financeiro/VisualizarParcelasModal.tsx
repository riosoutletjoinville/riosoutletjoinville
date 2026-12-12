// components/dashboard/financeiro/VisualizarParcelasModal.tsx
"use client";
import {
  X,
  CheckCircle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Filter,
  FileText,
  Edit,
  DollarSign,
  Clock,
} from "lucide-react";
import { useState, useEffect } from "react";
import ComprovantePagamento from "./ComprovantePagamento";
import { supabase } from "@/lib/supabase";
import Swal from "sweetalert2";
// ✅ IMPORTAR FUNÇÕES DO UTILITÁRIO
import { formatarDataLocal, formatarDataParaInput, obterDataAtualFormatada } from "@/utils/dateUtils";

// Sincronizar com as interfaces do ParcelasManagement
interface Cliente {
  id?: string;
  razao_social?: string;
  nome_fantasia?: string;
  nome?: string;
  sobrenome?: string;
}

interface Parcela {
  id: string;
  pre_pedido_id: string;
  numero_parcela: number;
  valor_parcela: number;
  valor_original?: number;
  saldo_restante?: number;
  data_vencimento: string;
  status: "pendente" | "pago" | "atrasado" | "cancelado" | "parcial";
  data_pagamento?: string;
  valor_pago?: number;
  observacao?: string;
  negociado?: boolean;
  observacao_negociacao?: string;
}

interface VisualizarParcelasModalProps {
  isOpen: boolean;
  onClose: () => void;
  parcelas: Parcela[];
  prePedidoId: string;
  total: number;
  cliente: Cliente | null;
  onMarcarComoPago: (parcela: Parcela) => Promise<void>;
  onPagamentoParcial?: (parcela: Parcela) => Promise<void>;
  onNegociarParcela?: (parcela: Parcela) => Promise<void>;
  onVerHistorico?: (parcela: Parcela) => Promise<void>;
  onParcelasAtualizadas?: () => void;
}

export default function VisualizarParcelasModal({
  isOpen,
  onClose,
  parcelas: parcelasIniciais,
  prePedidoId,
  total,
  cliente,
  onMarcarComoPago,
  onPagamentoParcial,
  onNegociarParcela,
  onVerHistorico,
  onParcelasAtualizadas,
}: VisualizarParcelasModalProps) {
  const [paginaAtual, setPaginaAtual] = useState(1);
  const [itensPorPagina, setItensPorPagina] = useState(10);
  const [filtroStatus, setFiltroStatus] = useState<string>("todos");
  const [comprovanteAberto, setComprovanteAberto] = useState(false);
  const [parcelaSelecionada, setParcelaSelecionada] = useState<Parcela | null>(null);
  const [editandoData, setEditandoData] = useState<string | null>(null);
  const [novaData, setNovaData] = useState<string>("");
  const [salvandoData, setSalvandoData] = useState(false);
  const [parcelas, setParcelas] = useState<Parcela[]>(parcelasIniciais);

  useEffect(() => {
    setParcelas(parcelasIniciais);
  }, [parcelasIniciais]);

  useEffect(() => {
    if (isOpen) {
      setPaginaAtual(1);
      setEditandoData(null);
      setNovaData("");
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // ✅ CORREÇÃO: Filtrar usando as funções do utilitário
  const parcelasFiltradas = parcelas.filter((parcela) => {
    if (filtroStatus === "todos") return true;

    if (filtroStatus === "atrasadas") {
      const dataAtual = obterDataAtualFormatada();
      return (
        (parcela.status === "pendente" || parcela.status === "parcial") &&
        formatarDataParaInput(parcela.data_vencimento) < dataAtual
      );
    }

    return parcela.status === filtroStatus;
  });

  const indiceUltimoItem = paginaAtual * itensPorPagina;
  const indicePrimeiroItem = indiceUltimoItem - itensPorPagina;
  const parcelasPaginadas = parcelasFiltradas.slice(
    indicePrimeiroItem,
    indiceUltimoItem
  );
  const totalPaginas = Math.ceil(parcelasFiltradas.length / itensPorPagina);

  const mudarPagina = (numeroPagina: number) => {
    setPaginaAtual(numeroPagina);
  };

  const irParaProximaPagina = () => {
    if (paginaAtual < totalPaginas) {
      setPaginaAtual(paginaAtual + 1);
    }
  };

  const irParaPaginaAnterior = () => {
    if (paginaAtual > 1) {
      setPaginaAtual(paginaAtual - 1);
    }
  };

  const handleAlterarDataVencimento = async (parcelaId: string) => {
    if (!novaData) return;

    setSalvandoData(true);
    try {
      const dataFormatada = `${novaData}T00:00:00.000Z`;

      const { error } = await supabase
        .from("pre_pedido_parcelas")
        .update({
          data_vencimento: dataFormatada,
          updated_at: new Date().toISOString(),
        })
        .eq("id", parcelaId);

      if (error) throw error;

      const novasParcelas = [...parcelas];
      const parcelaIndex = novasParcelas.findIndex((p) => p.id === parcelaId);
      if (parcelaIndex !== -1) {
        novasParcelas[parcelaIndex] = {
          ...novasParcelas[parcelaIndex],
          data_vencimento: dataFormatada,
        };
        setParcelas(novasParcelas);
      }

      setEditandoData(null);
      setNovaData("");

      Swal.fire("Sucesso!", "Data alterada com sucesso.", "success");
    } catch (error) {
      console.error("Erro:", error);
      Swal.fire("Erro", "Não foi possível alterar a data.", "error");
    } finally {
      setSalvandoData(false);
    }
  };

  // ✅ CORREÇÃO: Usar formatarDataParaInput em vez de TimezoneData
  const iniciarEdicaoData = (parcela: Parcela) => {
    setEditandoData(parcela.id);
    const dataCorrigida = formatarDataParaInput(parcela.data_vencimento);
    setNovaData(dataCorrigida);
  };

  const cancelarEdicaoData = () => {
    setEditandoData(null);
    setNovaData("");
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pago":
        return "bg-green-100 text-green-800";
      case "atrasado":
        return "bg-red-100 text-red-800";
      case "cancelado":
        return "bg-gray-100 text-gray-800";
      case "parcial":
        return "bg-blue-100 text-blue-800";
      default:
        return "bg-yellow-100 text-yellow-800";
    }
  };

  const getStatusBadge = (parcela: Parcela) => {
    if (parcela.status === "parcial") {
      return (
        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
          <DollarSign size={12} className="mr-1" />
          Parcial ({((parcela.valor_pago || 0) / parcela.valor_parcela * 100).toFixed(0)}%)
        </span>
      );
    }
    
    // ✅ CORREÇÃO: Usar formatarDataParaInput e obterDataAtualFormatada
    if (parcela.status === "pendente" && formatarDataParaInput(parcela.data_vencimento) < obterDataAtualFormatada()) {
      return (
        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
          <Clock size={12} className="mr-1" />
          Atrasada
        </span>
      );
    }

    const statusMap: { [key: string]: { label: string; icon: any; color: string } } = {
      pendente: { label: "Pendente", icon: Clock, color: "bg-yellow-100 text-yellow-800" },
      pago: { label: "Pago", icon: CheckCircle, color: "bg-green-100 text-green-800" },
      cancelado: { label: "Cancelado", icon: X, color: "bg-gray-100 text-gray-800" },
    };
    
    const config = statusMap[parcela.status] || statusMap.pendente;
    const Icon = config.icon;
    
    return (
      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${config.color}`}>
        <Icon size={12} className="mr-1" />
        {config.label}
      </span>
    );
  };

  const getClienteNome = (cliente: Cliente | null) => {
    if (!cliente) return "Cliente não informado";
    if (cliente.razao_social) return cliente.razao_social;
    if (cliente.nome_fantasia) return cliente.nome_fantasia;
    return `${cliente.nome || ""} ${cliente.sobrenome || ""}`.trim();
  };

  // ✅ CORREÇÃO: Calcular totais usando as funções do utilitário
  const totalPendente = parcelasFiltradas
    .filter(
      (p) =>
        (p.status === "pendente" || p.status === "parcial") &&
        formatarDataParaInput(p.data_vencimento) >= obterDataAtualFormatada()
    )
    .reduce((sum, p) => sum + (p.saldo_restante ?? p.valor_parcela), 0);

  const totalAtrasado = parcelasFiltradas
    .filter(
      (p) =>
        (p.status === "pendente" || p.status === "parcial") &&
        formatarDataParaInput(p.data_vencimento) < obterDataAtualFormatada()
    )
    .reduce((sum, p) => sum + (p.saldo_restante ?? p.valor_parcela), 0);

  const totalPago = parcelasFiltradas
    .filter((p) => p.status === "pago")
    .reduce((sum, p) => sum + (p.valor_pago || p.valor_parcela), 0);

  const abrirComprovante = (parcela: Parcela) => {
    setParcelaSelecionada(parcela);
    setComprovanteAberto(true);
  };

  return (
    <>
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg p-6 w-full max-w-6xl max-h-[90vh] overflow-y-auto">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-xl font-semibold">Parcelas do Cliente</h2>
              <p className="text-gray-600">{getClienteNome(cliente)}</p>
              <p className="text-sm text-gray-500">
                ID do Pré-Pedido: {prePedidoId}
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-gray-500 hover:text-gray-700"
            >
              <X size={24} />
            </button>
          </div>

          {/* Resumo do Cliente */}
          <div className="mb-6 p-4 bg-gray-50 rounded-lg">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div>
                <p className="text-sm text-gray-600">Total do Pedido</p>
                <p className="font-semibold">R$ {total.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Nº de Parcelas</p>
                <p className="font-semibold">{parcelasFiltradas.length}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Pendente</p>
                <p className="font-semibold text-yellow-600">
                  R$ {totalPendente.toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Atrasado</p>
                <p className="font-semibold text-red-600">
                  R$ {totalAtrasado.toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Pago</p>
                <p className="font-semibold text-green-600">
                  R$ {totalPago.toFixed(2)}
                </p>
              </div>
            </div>
          </div>

          {/* Filtros */}
          <div className="bg-white rounded-lg p-4 mb-4 border border-gray-200">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex items-center space-x-2">
                <Filter size={16} className="text-gray-500" />
                <span className="text-sm font-medium text-gray-700">
                  Filtros:
                </span>
              </div>
              <div className="flex flex-col md:flex-row gap-4">
                <div className="flex items-center space-x-2">
                  <label className="text-sm text-gray-600 whitespace-nowrap">
                    Status:
                  </label>
                  <select
                    value={filtroStatus}
                    onChange={(e) => setFiltroStatus(e.target.value)}
                    className="border border-gray-300 rounded-md px-3 py-2 text-sm"
                  >
                    <option value="todos">Todos</option>
                    <option value="pendente">Pendentes</option>
                    <option value="parcial">Pagamento Parcial</option>
                    <option value="atrasadas">Atrasadas</option>
                    <option value="pago">Pagas</option>
                    <option value="cancelado">Canceladas</option>
                  </select>
                </div>
                <button
                  onClick={() => setFiltroStatus("todos")}
                  className="px-3 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 text-sm whitespace-nowrap"
                >
                  Limpar Filtro
                </button>
              </div>
            </div>
          </div>

          {/* Controles de Paginação - Topo */}
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm text-gray-600">
              Mostrando {indicePrimeiroItem + 1}-
              {Math.min(indiceUltimoItem, parcelasFiltradas.length)} de{" "}
              {parcelasFiltradas.length} parcelas
            </div>
            <div className="flex items-center space-x-2">
              <label className="text-sm text-gray-600">Itens por página:</label>
              <select
                value={itensPorPagina}
                onChange={(e) => {
                  setItensPorPagina(Number(e.target.value));
                  setPaginaAtual(1);
                }}
                className="border border-gray-300 rounded-md px-2 py-1 text-sm"
              >
                <option value="5">5</option>
                <option value="10">10</option>
                <option value="20">20</option>
                <option value="50">50</option>
              </select>
            </div>
          </div>

          {/* Tabela de Parcelas */}
          <div className="mb-4 space-y-3 xl:hidden">
            {parcelasPaginadas.map((parcela) => (
              <article
                key={parcela.id}
                className={`space-y-3 rounded-lg border p-4 ${
                  formatarDataParaInput(parcela.data_vencimento) <
                    obterDataAtualFormatada() &&
                  (parcela.status === "pendente" ||
                    parcela.status === "parcial")
                    ? "border-red-200 bg-red-50"
                    : "border-gray-200"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-medium">
                    Parcela {parcela.numero_parcela}ª
                  </h3>
                  {getStatusBadge(parcela)}
                </div>

                <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                  <div>
                    <dt className="text-gray-500">Valor</dt>
                    <dd>R$ {parcela.valor_parcela.toFixed(2)}</dd>
                    {parcela.saldo_restante !== undefined &&
                      parcela.saldo_restante > 0 &&
                      parcela.status !== "pago" && (
                        <dd className="text-xs text-blue-600">
                          Saldo: R$ {parcela.saldo_restante.toFixed(2)}
                        </dd>
                      )}
                  </div>
                  <div>
                    <dt className="text-gray-500">Valor pago</dt>
                    <dd>
                      {parcela.valor_pago
                        ? `R$ ${parcela.valor_pago.toFixed(2)}`
                        : "—"}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-gray-500">Vencimento</dt>
                    {editandoData === parcela.id ? (
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <input
                          type="date"
                          value={novaData}
                          onChange={(e) => setNovaData(e.target.value)}
                          className="h-10 min-w-0 flex-1 rounded border border-gray-300 px-2 text-sm"
                          onFocus={(e) => e.target.showPicker()}
                        />
                        <button
                          onClick={() =>
                            handleAlterarDataVencimento(parcela.id)
                          }
                          disabled={salvandoData}
                          className="h-10 rounded bg-green-600 px-3 text-white hover:bg-green-700 disabled:bg-gray-400"
                          aria-label="Salvar vencimento"
                        >
                          {salvandoData ? "..." : "✓"}
                        </button>
                        <button
                          onClick={cancelarEdicaoData}
                          className="h-10 rounded bg-red-600 px-3 text-white hover:bg-red-700"
                          aria-label="Cancelar alteração de vencimento"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <dd className="flex items-center gap-2">
                        <Calendar size={14} className="text-gray-400" />
                        {formatarDataLocal(parcela.data_vencimento)}
                        <button
                          onClick={() => iniciarEdicaoData(parcela)}
                          className="flex h-9 w-9 items-center justify-center rounded text-blue-600 hover:bg-blue-50 hover:text-blue-800"
                          title="Alterar data"
                          aria-label="Alterar data de vencimento"
                        >
                          <Edit size={14} />
                        </button>
                      </dd>
                    )}
                  </div>
                  <div>
                    <dt className="text-gray-500">Pagamento</dt>
                    <dd>
                      {parcela.data_pagamento
                        ? formatarDataLocal(parcela.data_pagamento)
                        : "—"}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap gap-2 border-t pt-3">
                  <button
                    onClick={() => iniciarEdicaoData(parcela)}
                    className="min-h-10 rounded-md bg-gray-500 px-3 py-2 text-xs text-white hover:bg-gray-600"
                    title="Alterar data"
                  >
                    <Edit size={12} className="mr-1 inline" />
                    Data
                  </button>
                  {parcela.status !== "pago" &&
                    parcela.status !== "cancelado" && (
                      <button
                        onClick={() => onMarcarComoPago(parcela)}
                        className="min-h-10 rounded-md bg-green-600 px-3 py-2 text-xs text-white hover:bg-green-700"
                        title="Pagar Total"
                      >
                        <CheckCircle size={12} className="mr-1 inline" />
                        Pagar Total
                      </button>
                    )}
                  {((parcela.saldo_restante !== undefined &&
                    parcela.saldo_restante > 0) ||
                    parcela.status === "parcial") &&
                    onPagamentoParcial && (
                      <button
                        onClick={() => onPagamentoParcial(parcela)}
                        className="min-h-10 rounded-md bg-blue-600 px-3 py-2 text-xs text-white hover:bg-blue-700"
                        title="Pagamento Parcial"
                      >
                        <DollarSign size={12} className="mr-1 inline" />
                        Pagar Parcial
                      </button>
                    )}
                  {parcela.status !== "pago" &&
                    parcela.status !== "cancelado" &&
                    onNegociarParcela && (
                      <button
                        onClick={() => onNegociarParcela(parcela)}
                        className="min-h-10 rounded-md bg-orange-600 px-3 py-2 text-xs text-white hover:bg-orange-700"
                        title="Negociar"
                      >
                        Negociar
                      </button>
                    )}
                  {onVerHistorico && (
                    <button
                      onClick={() => onVerHistorico(parcela)}
                      className="min-h-10 rounded-md bg-purple-600 px-3 py-2 text-xs text-white hover:bg-purple-700"
                      title="Histórico"
                    >
                      Histórico
                    </button>
                  )}
                  {parcela.status === "pago" && (
                    <button
                      onClick={() => abrirComprovante(parcela)}
                      className="min-h-10 rounded-md bg-blue-600 px-3 py-2 text-xs text-white hover:bg-blue-700"
                      title="Emitir Comprovante"
                    >
                      <FileText size={12} className="mr-1 inline" />
                      Comprovante
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
          <div className="mb-4 hidden overflow-x-auto xl:block">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Parcela
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Valor
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Vencimento
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Pagamento
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Valor Pago
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {parcelasPaginadas.map((parcela) => (
                  <tr
                    key={parcela.id}
                    // ✅ CORREÇÃO: Usar formatarDataParaInput e obterDataAtualFormatada
                    className={
                      formatarDataParaInput(parcela.data_vencimento) < obterDataAtualFormatada() &&
                      (parcela.status === "pendente" || parcela.status === "parcial")
                        ? "bg-red-50"
                        : ""
                    }
                  >
                    <td className="px-4 py-3 font-medium">
                      {parcela.numero_parcela}ª
                    </td>
                    <td className="px-4 py-3">
                      <div>
                        <span>R$ {parcela.valor_parcela.toFixed(2)}</span>
                        {parcela.saldo_restante !== undefined && parcela.saldo_restante > 0 && parcela.status !== "pago" && (
                          <div className="text-xs text-blue-600">
                            Saldo: R$ {parcela.saldo_restante.toFixed(2)}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {editandoData === parcela.id ? (
                        <div className="flex items-center space-x-2">
                          <input
                            type="date"
                            value={novaData}
                            onChange={(e) => setNovaData(e.target.value)}
                            className="border border-gray-300 rounded px-2 py-1 text-sm"
                            onFocus={(e) => e.target.showPicker()}
                          />
                          <button
                            onClick={() => handleAlterarDataVencimento(parcela.id)}
                            disabled={salvandoData}
                            className="px-2 py-1 bg-green-600 text-white rounded text-xs hover:bg-green-700 disabled:bg-gray-400"
                          >
                            {salvandoData ? "..." : "✓"}
                          </button>
                          <button
                            onClick={cancelarEdicaoData}
                            className="px-2 py-1 bg-red-600 text-white rounded text-xs hover:bg-red-700"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center space-x-2">
                          <Calendar size={14} className="text-gray-400" />
                          {/* ✅ CORREÇÃO: Usar formatarDataLocal */}
                          <span>
                            {formatarDataLocal(parcela.data_vencimento)}
                          </span>
                          <button
                            onClick={() => iniciarEdicaoData(parcela)}
                            className="ml-2 text-blue-600 hover:text-blue-800"
                            title="Alterar data"
                          >
                            <Edit size={12} />
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {getStatusBadge(parcela)}
                    </td>
                    <td className="px-4 py-3">
                      {/* ✅ CORREÇÃO: Usar formatarDataLocal */}
                      {parcela.data_pagamento
                        ? formatarDataLocal(parcela.data_pagamento)
                        : "-"}
                    </td>
                    <td className="px-4 py-3">
                      {parcela.valor_pago
                        ? `R$ ${parcela.valor_pago.toFixed(2)}`
                        : "-"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => iniciarEdicaoData(parcela)}
                          className="flex items-center px-2 py-1 bg-gray-500 text-white rounded-md hover:bg-gray-600 text-xs"
                          title="Alterar data"
                        >
                          <Edit size={12} className="mr-1" />
                          Data
                        </button>

                        {parcela.status !== "pago" && parcela.status !== "cancelado" && (
                          <button
                            onClick={() => onMarcarComoPago(parcela)}
                            className="flex items-center px-2 py-1 bg-green-600 text-white rounded-md hover:bg-green-700 text-xs"
                            title="Pagar Total"
                          >
                            <CheckCircle size={12} className="mr-1" />
                            Pagar Total
                          </button>
                        )}

                        {(parcela.saldo_restante !== undefined && parcela.saldo_restante > 0 || 
                          parcela.status === "parcial") && onPagamentoParcial && (
                          <button
                            onClick={() => onPagamentoParcial(parcela)}
                            className="flex items-center px-2 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-xs"
                            title="Pagamento Parcial"
                          >
                            <DollarSign size={12} className="mr-1" />
                            Pagar Parcial
                          </button>
                        )}

                        {parcela.status !== "pago" && parcela.status !== "cancelado" && onNegociarParcela && (
                          <button
                            onClick={() => onNegociarParcela(parcela)}
                            className="flex items-center px-2 py-1 bg-orange-600 text-white rounded-md hover:bg-orange-700 text-xs"
                            title="Negociar"
                          >
                            Negociar
                          </button>
                        )}

                        {onVerHistorico && (
                          <button
                            onClick={() => onVerHistorico(parcela)}
                            className="flex items-center px-2 py-1 bg-purple-600 text-white rounded-md hover:bg-purple-700 text-xs"
                            title="Histórico"
                          >
                            Histórico
                          </button>
                        )}

                        {parcela.status === "pago" && (
                          <button
                            onClick={() => abrirComprovante(parcela)}
                            className="flex items-center px-2 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-xs"
                            title="Emitir Comprovante"
                          >
                            <FileText size={12} className="mr-1" />
                            Comprovante
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Controles de Paginação - Rodapé */}
          {parcelasFiltradas.length > 0 && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm text-gray-600">
                Página {paginaAtual} de {totalPaginas}
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={irParaPaginaAnterior}
                  disabled={paginaAtual === 1}
                  className={`p-2 rounded-md ${
                    paginaAtual === 1
                      ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                      : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                  }`}
                >
                  <ChevronLeft size={16} />
                </button>

                {Array.from({ length: Math.min(5, totalPaginas) }, (_, i) => {
                  let numeroPagina;
                  if (totalPaginas <= 5) {
                    numeroPagina = i + 1;
                  } else if (paginaAtual <= 3) {
                    numeroPagina = i + 1;
                  } else if (paginaAtual >= totalPaginas - 2) {
                    numeroPagina = totalPaginas - 4 + i;
                  } else {
                    numeroPagina = paginaAtual - 2 + i;
                  }

                  return (
                    <button
                      key={numeroPagina}
                      onClick={() => mudarPagina(numeroPagina)}
                      className={`px-3 py-1 rounded-md text-sm ${
                        paginaAtual === numeroPagina
                          ? "bg-blue-600 text-white"
                          : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                      }`}
                    >
                      {numeroPagina}
                    </button>
                  );
                })}

                <button
                  onClick={irParaProximaPagina}
                  disabled={paginaAtual === totalPaginas}
                  className={`p-2 rounded-md ${
                    paginaAtual === totalPaginas
                      ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                      : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                  }`}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}

          {parcelasFiltradas.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              Nenhuma parcela encontrada com os filtros aplicados.
            </div>
          )}
        </div>
      </div>

      {/* Modal do Comprovante */}
      {comprovanteAberto && parcelaSelecionada && (
        <ComprovantePagamento
          isOpen={comprovanteAberto}
          onClose={() => setComprovanteAberto(false)}
          parcela={parcelaSelecionada}
          cliente={cliente}
          prePedidoId={prePedidoId}
        />
      )}
    </>
  );
}