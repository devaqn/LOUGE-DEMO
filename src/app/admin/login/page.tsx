import { redirect } from "next/navigation";
import { FormularioDeLogin } from "@/components/admin/FormularioDeLogin";
import { autenticadoNoPainel } from "@/lib/auth";
import { usandoSegredoDeDesenvolvimento, usandoSenhaPadrao } from "@/lib/segredo";

export default async function Login() {
  if (await autenticadoNoPainel()) redirect("/admin");
  return (
    <FormularioDeLogin
      avisoDeSeguranca={usandoSenhaPadrao() || usandoSegredoDeDesenvolvimento()}
    />
  );
}
