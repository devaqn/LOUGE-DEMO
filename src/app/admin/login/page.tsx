import { redirect } from "next/navigation";
import { FormularioDeLogin } from "@/components/admin/FormularioDeLogin";
import { autenticadoNoPainel } from "@/lib/auth";
import {
  faltaConfigurar,
  usandoSegredoDeDesenvolvimento,
  usandoSenhaPadrao,
} from "@/lib/segredo";

export default async function Login() {
  // A checagem vem antes do cookie: ler a sessao ja precisa do
  // segredo, e sem ele a pagina inteira estouraria.
  const pendente = faltaConfigurar();
  if (pendente) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 text-center">
        <h1 className="display text-xl text-noite-100">Loja não configurada</h1>
        <p className="mt-3 text-sm leading-relaxed text-noite-400">{pendente}</p>
      </div>
    );
  }

  if (await autenticadoNoPainel()) redirect("/admin");
  return (
    <FormularioDeLogin
      avisoDeSeguranca={usandoSenhaPadrao() || usandoSegredoDeDesenvolvimento()}
    />
  );
}
