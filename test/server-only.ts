// `server-only` existe para o BUILD do Next barrar um modulo de
// servidor importado por um Client Component. No Vitest nao ha essa
// fronteira -- tudo roda em Node -- e o pacote real lanca ao ser
// carregado. Este vazio ocupa o lugar dele durante os testes.
export {};
