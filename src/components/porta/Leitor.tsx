"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/* ============================================================
   O visor da camera.

   Usa o BarcodeDetector nativo quando o Android tem (rapido, zero
   download) e cai para o zxing so quando precisa -- num celular de
   portaria, baixar 300 KB de biblioteca com o 4G ruim da fila
   significa a porta parada esperando a pagina carregar.
============================================================ */

interface DetectorNativo {
  detect(fonte: CanvasImageSource): Promise<{ rawValue: string }[]>;
}
declare global {
  interface Window {
    BarcodeDetector?: {
      new (opcoes?: { formats?: string[] }): DetectorNativo;
      getSupportedFormats?(): Promise<string[]>;
    };
  }
}

interface LeitorDeReserva {
  decodeFromCanvas(canvas: HTMLCanvasElement): { getText(): string } | null;
}

/** Nao reprocessa o mesmo QR enquanto ele continua na frente da
 *  camera: sem isso, uma leitura vira trinta por segundo. */
const CARENCIA_MS = 2200;

export function Leitor({
  onLeitura,
  pausado,
}: {
  onLeitura: (texto: string) => void;
  pausado: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ultimo = useRef<{ texto: string; em: number }>({ texto: "", em: 0 });
  const rodando = useRef(true);

  const [erro, setErro] = useState<string | null>(null);
  const [pronto, setPronto] = useState(false);

  const emitir = useCallback(
    (texto: string) => {
      const agora = Date.now();
      if (texto === ultimo.current.texto && agora - ultimo.current.em < CARENCIA_MS) {
        return;
      }
      ultimo.current = { texto, em: agora };
      onLeitura(texto);
    },
    [onLeitura],
  );

  useEffect(() => {
    rodando.current = true;
    let fluxo: MediaStream | null = null;
    let timer: number | null = null;

    async function iniciar() {
      try {
        fluxo = await navigator.mediaDevices.getUserMedia({
          // `environment` = camera traseira. A frontal leria o rosto
          // do seguranca, nao o celular do cliente.
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = fluxo;
        await video.play();
        setPronto(true);

        const nativo = window.BarcodeDetector
          ? new window.BarcodeDetector({ formats: ["qr_code"] })
          : null;

        let zxing: LeitorDeReserva | null = null;
        if (!nativo) {
          const mod = await import("@zxing/browser");
          zxing = new mod.BrowserQRCodeReader() as unknown as LeitorDeReserva;
        }

        const varrer = async () => {
          if (!rodando.current) return;
          const canvas = canvasRef.current;
          if (video.readyState === video.HAVE_ENOUGH_DATA && canvas) {
            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            if (ctx) {
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              ctx.drawImage(video, 0, 0);
              try {
                if (nativo) {
                  const achados = await nativo.detect(canvas);
                  if (achados[0]?.rawValue) emitir(achados[0].rawValue);
                } else if (zxing) {
                  const r = zxing.decodeFromCanvas(canvas);
                  if (r) emitir(r.getText());
                }
              } catch {
                // Quadro sem QR e o caso normal, nao um erro.
              }
            }
          }
          // ~8 quadros por segundo: passa longe do necessario para a
          // fila e nao esquenta o aparelho a noite inteira.
          timer = window.setTimeout(varrer, 120);
        };
        void varrer();
      } catch (err) {
        setErro(
          err instanceof DOMException && err.name === "NotAllowedError"
            ? "Permissão de câmera negada. Libere nas configurações do navegador."
            : "Não foi possível abrir a câmera.",
        );
      }
    }

    void iniciar();
    return () => {
      rodando.current = false;
      if (timer) clearTimeout(timer);
      fluxo?.getTracks().forEach((t) => t.stop());
    };
  }, [emitir]);

  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-card bg-black">
      <video
        ref={videoRef}
        playsInline
        muted
        className={`size-full object-cover transition ${pausado ? "opacity-25 blur-sm" : ""}`}
      />
      <canvas ref={canvasRef} className="hidden" />

      {pronto && !pausado && (
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute inset-[14%] rounded-lg border-2 border-ouro-400/70" />
          <div className="absolute inset-x-[14%] top-[14%] h-[72%] overflow-hidden">
            <div className="h-0.5 w-full animate-varre bg-ouro-400/80" />
          </div>
        </div>
      )}

      {erro && (
        <div className="absolute inset-0 flex items-center justify-center bg-noite-1000/95 p-6 text-center">
          <p className="text-sm text-rubi-300">{erro}</p>
        </div>
      )}

      {!pronto && !erro && (
        <div className="absolute inset-0 flex items-center justify-center">
          <p className="text-sm text-noite-400">abrindo a câmera…</p>
        </div>
      )}
    </div>
  );
}
