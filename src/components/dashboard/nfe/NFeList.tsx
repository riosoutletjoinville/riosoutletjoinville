// src/components/dashboard/NFeList.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { NFeStatusBadge } from "./NFeStatusBadge";
import {
  Eye,
  Download,
  XCircle,
  Loader2,
  FileText,
  AlertCircle,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface NFeListProps {
  nfes: any[];
  onRefresh: () => void;
}

export function NFeList({ nfes, onRefresh }: NFeListProps) {
  const router = useRouter();
  const [cancelando, setCancelando] = useState<string | null>(null);
  const [justificativa, setJustificativa] = useState("");
  const [erroCancelamento, setErroCancelamento] = useState("");
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [nfeSelecionada, setNfeSelecionada] = useState<any>(null);
  const [baixandoXML, setBaixandoXML] = useState<string | null>(null);
  const [baixandoDanfe, setBaixandoDanfe] = useState<string | null>(null);

  const formatarValor = (valor: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(valor);
  };

  const formatarData = (data: string) => {
    if (!data) return "-";
    return format(new Date(data), "dd/MM/yyyy HH:mm", { locale: ptBR });
  };

  const handleVisualizar = (nfeId: string) => {
    router.push(`/dashboard/nfe/${nfeId}`);
  };

  const handleCancelarClick = (nfe: any) => {
    setNfeSelecionada(nfe);
    setJustificativa("");
    setErroCancelamento("");
    setShowCancelDialog(true);
  };

  const handleConfirmarCancelamento = async () => {
    if (!nfeSelecionada) return;

    if (justificativa.length < 15) {
      setErroCancelamento("Justificativa deve ter no mínimo 15 caracteres");
      return;
    }

    setCancelando(nfeSelecionada.id);
    setErroCancelamento("");

    try {
      const response = await fetch(
        `/api/nfe/${nfeSelecionada.id}/cancelar?justificativa=${encodeURIComponent(justificativa)}`,
        { method: "DELETE" },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Erro ao cancelar NF-e");
      }

      setShowCancelDialog(false);
      onRefresh();
    } catch (error) {
      setErroCancelamento(
        error instanceof Error ? error.message : "Erro ao cancelar NF-e",
      );
    } finally {
      setCancelando(null);
    }
  };

  const handleDownloadXML = async (nfe: any) => {
    setBaixandoXML(nfe.id);
    try {
      const response = await fetch(`/api/nfe/${nfe.id}/documento?tipo=xml`);
      if (!response.ok) throw new Error("Erro ao baixar XML");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `NF-${nfe.chave_acesso || nfe.numero_nf}.xml`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Erro ao baixar XML:", error);
      alert("Erro ao baixar XML");
    } finally {
      setBaixandoXML(null);
    }
  };

  const handleDownloadDanfe = async (nfe: any) => {
    setBaixandoDanfe(nfe.id);
    try {
      const response = await fetch(`/api/nfe/${nfe.id}/documento?tipo=danfe`);
      if (!response.ok) throw new Error("Erro ao baixar DANFE");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `DANFE-${nfe.chave_acesso || nfe.numero_nf}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Erro ao baixar DANFE:", error);
      alert("Erro ao baixar DANFE");
    } finally {
      setBaixandoDanfe(null);
    }
  };

  const renderActions = (nfe: any) => (
    <div className="flex flex-wrap justify-end gap-1">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => handleVisualizar(nfe.id)}
        title="Visualizar"
        aria-label="Visualizar NF-e"
      >
        <Eye className="h-4 w-4" />
      </Button>

      {(nfe.caminho_xml || nfe.xml_nf) && (
        <Button
          variant="ghost"
          size="icon"
          onClick={() => handleDownloadXML(nfe)}
          disabled={baixandoXML === nfe.id}
          title="Download XML"
          aria-label="Download XML"
        >
          {baixandoXML === nfe.id ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
        </Button>
      )}

      {nfe.status === "autorizada" && nfe.danfe_url && (
        <Button
          variant="ghost"
          size="icon"
          onClick={() => handleDownloadDanfe(nfe)}
          disabled={baixandoDanfe === nfe.id}
          title="Download DANFE"
          aria-label="Download DANFE"
        >
          {baixandoDanfe === nfe.id ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <FileText className="h-4 w-4" />
          )}
        </Button>
      )}

      {(nfe.status === "autorizada" || nfe.status === "processando") && (
        <Button
          variant="ghost"
          size="icon"
          onClick={() => handleCancelarClick(nfe)}
          className="text-destructive hover:text-destructive"
          title={
            nfe.status === "processando"
              ? "Cancelar envio e liberar pedido"
              : "Cancelar NF-e"
          }
          aria-label={
            nfe.status === "processando"
              ? "Cancelar envio e liberar pedido"
              : "Cancelar NF-e"
          }
        >
          <XCircle className="h-4 w-4" />
        </Button>
      )}
    </div>
  );

  if (nfes.length === 0) {
    return (
      <div className="text-center py-12 border rounded-lg bg-muted/10">
        <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
        <h3 className="text-lg font-medium mb-2">Nenhuma NF-e encontrada</h3>
        <p className="text-sm text-muted-foreground mb-4">
          Comece emitindo uma nova nota fiscal
        </p>
        <Button onClick={() => router.push("/dashboard/nfe/emitir")}>
          Emitir NF-e
        </Button>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3 xl:hidden">
        {nfes.map((nfe) => (
          <article key={nfe.id} className="rounded-lg border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">
                  NF-e {nfe.numero}
                </p>
                <p className="break-words font-medium">
                  {nfe.destinatario_nome}
                </p>
                <p className="break-all text-xs text-muted-foreground">
                  {nfe.destinatario_cpf_cnpj}
                </p>
              </div>
              <NFeStatusBadge status={nfe.status} />
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Série</dt>
                <dd>{nfe.serie}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Valor</dt>
                <dd className="font-medium">{formatarValor(nfe.valor_total)}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-muted-foreground">Data de emissão</dt>
                <dd>
                  {nfe.data_emissao ? formatarData(nfe.data_emissao) : "-"}
                </dd>
              </div>
            </dl>

            <div className="mt-3 border-t pt-2">{renderActions(nfe)}</div>
          </article>
        ))}
      </div>

      <div className="hidden border rounded-lg overflow-hidden xl:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Número</TableHead>
              <TableHead>Série</TableHead>
              <TableHead>Destinatário</TableHead>
              <TableHead>Valor</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Data Emissão</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {nfes.map((nfe) => (
              <TableRow key={nfe.id}>
                <TableCell className="font-medium">{nfe.numero}</TableCell>
                <TableCell>{nfe.serie}</TableCell>
                <TableCell>
                  <div>
                    <div className="font-medium">{nfe.destinatario_nome}</div>
                    <div className="text-xs text-muted-foreground">
                      {nfe.destinatario_cpf_cnpj}
                    </div>
                  </div>
                </TableCell>
                <TableCell>{formatarValor(nfe.valor_total)}</TableCell>
                <TableCell>
                  <NFeStatusBadge status={nfe.status} />
                </TableCell>
                <TableCell>
                  {nfe.data_emissao ? formatarData(nfe.data_emissao) : "-"}
                </TableCell>
                <TableCell className="text-right">
                  {renderActions(nfe)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Dialog de Cancelamento */}
      <AlertDialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar NF-e</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja cancelar a NF-e {nfeSelecionada?.numero}?
              Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="justificativa">
                Justificativa do cancelamento
              </Label>
              <Input
                id="justificativa"
                placeholder="Digite a justificativa (mínimo 15 caracteres)"
                value={justificativa}
                onChange={(e) => setJustificativa(e.target.value)}
              />
              {justificativa.length > 0 && justificativa.length < 15 && (
                <p className="text-xs text-destructive">
                  Faltam {15 - justificativa.length} caracteres
                </p>
              )}
            </div>

            {erroCancelamento && (
              <div className="flex items-center gap-2 text-sm text-destructive">
                <AlertCircle className="h-4 w-4" />
                <span>{erroCancelamento}</span>
              </div>
            )}
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={!!cancelando}>
              Voltar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmarCancelamento}
              disabled={
                !justificativa || justificativa.length < 15 || !!cancelando
              }
              className="bg-destructive hover:bg-destructive/90"
            >
              {cancelando ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Cancelando...
                </>
              ) : (
                "Confirmar Cancelamento"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
