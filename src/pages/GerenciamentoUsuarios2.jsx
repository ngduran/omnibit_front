import React, { useState, useEffect, useMemo } from 'react';
import { usuarioService } from '../services/usuarioService';
import { cargoService } from '../services/cargoService';
import { pastoralService } from '../services/pastoralService';
import { toast } from 'sonner';

const FORMATAR_PERFIL = {
  ROLE_ROOT: 'Root',
  ROLE_ADMIN: 'Administrador',
  ROLE_COORDENADOR: 'Coordenador',
  ROLE_MEMBRO: 'Membro',
  ROLE_USUARIO: 'Usuário'
};

/* ------------------------------------------------------------------ */
/* Formatação SOMENTE DE EXIBIÇÃO                                      */
/* Os dados continuam exatamente como vêm do banco (filtros, ordenação */
/* e comparações usam o valor original). Só o texto mostrado muda.     */
/* ------------------------------------------------------------------ */
const PREPOSICOES = new Set(['a', 'e', 'o', 'as', 'os', 'da', 'de', 'do', 'das', 'dos', 'em', 'na', 'no', 'nas', 'nos', 'para', 'com', 'por']);
// Siglas que devem continuar em maiúsculas. Acrescente aqui as que existirem nas suas pastorais e cargos.
const SIGLAS_MANTIDAS = new Set(['CEB', 'RCC', 'ECC', 'EJC', 'MESC', 'PASCOM', 'CNBB', 'TI', 'RH']);
const ORIGENS_EXIBICAO = { OMNIBIT: 'OmniBit', AUCTORITAS: 'Auctoritas' };

function formatarTexto(valor) {
  if (valor === null || valor === undefined) return '';
  const texto = String(valor).trim();
  if (!texto) return '';
  // Se já tem letras minúsculas, o texto já está correto e não é alterado
  if (texto !== texto.toUpperCase()) return texto;
  return texto.toLowerCase().replace(/\p{L}+/gu, (palavra, posicao) => {
    const maiuscula = palavra.toUpperCase();
    if (SIGLAS_MANTIDAS.has(maiuscula)) return maiuscula;
    if (posicao > 0 && PREPOSICOES.has(palavra)) return palavra;
    return palavra.charAt(0).toUpperCase() + palavra.slice(1);
  });
}

function formatarOrigem(valor) {
  if (!valor) return '';
  return ORIGENS_EXIBICAO[String(valor).toUpperCase()] || formatarTexto(valor);
}

const ROTULO_SITUACAO = {
  ATIVO: 'Ativo',
  CONVITE_PENDENTE: 'Convite pendente',
  SEM_VINCULO: 'Sem vínculo pastoral'
};

/* ------------------------------------------------------------------ */
/* Peças visuais                                                       */
/* ------------------------------------------------------------------ */
const CORES_SELO = {
  verde: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
  ambar: 'bg-amber-50 text-amber-800 ring-amber-600/25',
  rosa: 'bg-rose-50 text-rose-800 ring-rose-600/20',
  cinza: 'bg-slate-100 text-slate-700 ring-slate-500/20'
};

function Selo({ cor, children }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${CORES_SELO[cor]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {children}
    </span>
  );
}

function Icone({ children, className = 'h-4 w-4' }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const IconeBusca = ({ className }) => (
  <Icone className={className}>
    <circle cx="11" cy="11" r="7" />
    <path d="M21 21l-4.3-4.3" />
  </Icone>
);
const IconeAtualizar = ({ className }) => (
  <Icone className={className}>
    <path d="M20 11a8 8 0 00-14.9-3M4 5v4h4" />
    <path d="M4 13a8 8 0 0014.9 3M20 19v-4h-4" />
  </Icone>
);
const IconeFiltro = ({ className }) => (
  <Icone className={className}>
    <path d="M3 5h18l-7 8v6l-4 2v-8L3 5z" />
  </Icone>
);
const IconeSeta = ({ className }) => (
  <Icone className={className}>
    <path d="M6 9l6 6 6-6" />
  </Icone>
);
const IconeAlerta = ({ className }) => (
  <Icone className={className}>
    <path d="M12 3l10 18H2L12 3z" />
    <path d="M12 10v4M12 17.5h.01" />
  </Icone>
);
const IconeUsuarios = ({ className }) => (
  <Icone className={className}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20a6.5 6.5 0 0113 0" />
    <path d="M16 4.5a3.5 3.5 0 010 7M18 14.5a6.5 6.5 0 013.5 5.5" />
  </Icone>
);

const CLASSE_CAMPO =
  'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 placeholder:text-slate-500 outline-none transition focus:border-[#6b2142] focus:ring-4 focus:ring-[#6b2142]/15';

function Campo({ id, rotulo, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-slate-600">
        {rotulo}
      </label>
      {children}
    </div>
  );
}

function Selecao({ id, value, onChange, children }) {
  return (
    <div className="relative">
      <select
        id={id}
        value={value}
        onChange={onChange}
        className={`${CLASSE_CAMPO} cursor-pointer appearance-none pr-9`}
      >
        {children}
      </select>
      <IconeSeta className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
    </div>
  );
}

function Vazio({ texto }) {
  return <span className="text-slate-400" title={texto} aria-label={texto}>—</span>;
}

export default function GerenciamentoUsuarios() {
  // Dados brutos carregados do backend
  const [usuariosConsolidados, setUsuariosConsolidados] = useState([]);
  const [cargos, setCargos] = useState([]);
  const [pastorais, setPastorais] = useState([]);

  // Estados de controle de requisição
  const [loading, setLoading] = useState(false);
  const [erroCarregamento, setErroCarregamento] = useState(null);

  // Estado visual: exibição dos filtros avançados
  const [mostrarMaisFiltros, setMostrarMaisFiltros] = useState(false);

  // Estados dos campos de filtro (inputs antes de clicar em "Pesquisar")
  const [filtroInputs, setFiltroInputs] = useState({
    pesquisaGeral: '',
    nome: '',
    email: '',
    origem: '',
    perfil: '',
    pastoralUuid: '',
    cargoUuid: '',
    situacaoCadastro: '',
    emailValidado: ''
  });

  // Estados dos filtros efetivamente aplicados
  const [filtrosAplicados, setFiltrosAplicados] = useState({
    pesquisaGeral: '',
    nome: '',
    email: '',
    origem: '',
    perfil: '',
    pastoralUuid: '',
    cargoUuid: '',
    situacaoCadastro: '',
    emailValidado: ''
  });

  // Ordenação e paginação
  const [ordenacao, setOrdenacao] = useState({ campo: 'nome', direcao: 'asc' });
  const [paginaAtual, setPaginaAtual] = useState(1);
  const [itensPorPagina, setItensPorPagina] = useState(10);

  useEffect(() => {
    carregarDados();
  }, []);

  const carregarDados = async () => {
    setLoading(true);
    setErroCarregamento(null);

    try {
      const [resVinculos, resAuctoritas, resCargos, resPastorais] = await Promise.all([
        usuarioService.listar(),
        usuarioService.listarDetalhesAuctoritas('OMNIBIT'),
        cargoService.listar(),
        pastoralService.listar()
      ]);

      if (!resVinculos.success) {
        throw new Error(typeof resVinculos.message === 'string' ? resVinculos.message : 'Falha ao carregar vínculos de usuários no OmniBit.');
      }

      if (!resAuctoritas.success) {
        throw new Error(typeof resAuctoritas.message === 'string' ? resAuctoritas.message : 'Falha ao consultar dados cadastrais no Auctoritas.');
      }

      if (resCargos.success) setCargos(resCargos.data || []);
      if (resPastorais.success) setPastorais(resPastorais.data || []);

      const listaVinculos = resVinculos.data || [];
      const listaAuctoritas = resAuctoritas.data || [];

      // Indexa usuários do Auctoritas por UUID (case-insensitive)
      const mapaAuctoritasPorUuid = new Map();
      listaAuctoritas.forEach((u) => {
        if (u.uuid) {
          mapaAuctoritasPorUuid.set(String(u.uuid).toLowerCase(), u);
        }
      });

      const uuidsProcessados = new Set();
      const consolidados = [];

      // 1. Percorre os vínculos operacionais do OmniBit (garante integridade de Pastoral e Cargo)
      listaVinculos.forEach((vinculo) => {
        const authUuidNorm = vinculo.authUuid ? String(vinculo.authUuid).toLowerCase() : null;
        const dadosAuth = authUuidNorm ? mapaAuctoritasPorUuid.get(authUuidNorm) : null;

        if (authUuidNorm) {
          uuidsProcessados.add(authUuidNorm);
        }

        const situacaoCadastro = vinculo.authUuid ? 'ATIVO' : 'CONVITE_PENDENTE';

        consolidados.push({
          chaveUnica: `omnibit-${vinculo.id}`,
          nome: dadosAuth?.nome || vinculo.nomeConvidado || 'Usuário sem nome',
          usuario: dadosAuth?.usuario || '-',
          email: dadosAuth?.email || '',
          telefone: dadosAuth?.telefone || '',
          origem: dadosAuth?.origem || 'OMNIBIT',
          perfis: dadosAuth?.perfis || [],
          pastoralUuid: vinculo.pastoral?.uuid ? String(vinculo.pastoral.uuid) : '',
          pastoralNome: vinculo.pastoral?.nome || 'Não vinculada',
          cargoUuid: vinculo.cargo?.uuid ? String(vinculo.cargo.uuid) : '',
          cargoNome: vinculo.cargo?.nome || 'Não vinculado',
          situacaoCadastro,
          validationEmail: dadosAuth ? Boolean(dadosAuth.validationEmail) : null
        });
      });

      // 2. Inclui usuários do Auctoritas com origem OMNIBIT que ainda não possuem registro em tb_usuario_perfil
      listaAuctoritas.forEach((u) => {
        const uuidNorm = u.uuid ? String(u.uuid).toLowerCase() : '';
        if (uuidNorm && !uuidsProcessados.has(uuidNorm)) {
          consolidados.push({
            chaveUnica: `auct-${uuidNorm}`,
            nome: u.nome || 'Usuário sem nome',
            usuario: u.usuario || '-',
            email: u.email || '',
            telefone: u.telefone || '',
            origem: u.origem || 'OMNIBIT',
            perfis: u.perfis || [],
            pastoralUuid: '',
            pastoralNome: 'Sem pastoral vinculada',
            cargoUuid: '',
            cargoNome: 'Sem cargo vinculado',
            situacaoCadastro: 'SEM_VINCULO',
            validationEmail: Boolean(u.validationEmail)
          });
        }
      });

      setUsuariosConsolidados(consolidados);
    } catch (error) {
      const msg = error.message || 'Não foi possível carregar os usuários. Verifique a conexão com o servidor.';
      setErroCarregamento(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  // Opções dinâmicas de Origem e Perfis existentes nos dados reais
  const origensDisponiveis = useMemo(() => {
    const setOrigens = new Set(usuariosConsolidados.map((u) => u.origem).filter(Boolean));
    return Array.from(setOrigens).sort();
  }, [usuariosConsolidados]);

  const perfisDisponiveis = useMemo(() => {
    const setPerfis = new Set();
    usuariosConsolidados.forEach((u) => (u.perfis || []).forEach((p) => setPerfis.add(p)));
    return Array.from(setPerfis).sort();
  }, [usuariosConsolidados]);

  // Aplicação combinada de todos os filtros + ordenação
  const usuariosFiltrados = useMemo(() => {
    const termoGeral = filtrosAplicados.pesquisaGeral.trim().toLowerCase();
    const termoNome = filtrosAplicados.nome.trim().toLowerCase();
    const termoEmail = filtrosAplicados.email.trim().toLowerCase();

    const filtrados = usuariosConsolidados.filter((u) => {
      // Pesquisa geral: nome, e-mail ou telefone
      if (termoGeral) {
        const matchGeral =
          (u.nome || '').toLowerCase().includes(termoGeral) ||
          (u.email || '').toLowerCase().includes(termoGeral) ||
          (u.telefone || '').toLowerCase().includes(termoGeral);
        if (!matchGeral) return false;
      }

      if (termoNome && !(u.nome || '').toLowerCase().includes(termoNome)) {
        return false;
      }

      if (termoEmail && !(u.email || '').toLowerCase().includes(termoEmail)) {
        return false;
      }

      if (filtrosAplicados.origem && u.origem !== filtrosAplicados.origem) {
        return false;
      }

      if (filtrosAplicados.perfil && !(u.perfis || []).includes(filtrosAplicados.perfil)) {
        return false;
      }

      if (filtrosAplicados.pastoralUuid && u.pastoralUuid !== filtrosAplicados.pastoralUuid) {
        return false;
      }

      if (filtrosAplicados.cargoUuid && u.cargoUuid !== filtrosAplicados.cargoUuid) {
        return false;
      }

      if (filtrosAplicados.situacaoCadastro && u.situacaoCadastro !== filtrosAplicados.situacaoCadastro) {
        return false;
      }

      if (filtrosAplicados.emailValidado !== '') {
        const esperado = filtrosAplicados.emailValidado === 'true';
        if (u.validationEmail !== esperado) return false;
      }

      return true;
    });

    // Ordenação
    return [...filtrados].sort((a, b) => {
      const dir = ordenacao.direcao === 'asc' ? 1 : -1;
      let valA = '';
      let valB = '';

      switch (ordenacao.campo) {
        case 'email':
          valA = a.email || '';
          valB = b.email || '';
          break;
        case 'pastoral':
          valA = a.pastoralNome || '';
          valB = b.pastoralNome || '';
          break;
        case 'cargo':
          valA = a.cargoNome || '';
          valB = b.cargoNome || '';
          break;
        case 'situacao':
          valA = a.situacaoCadastro || '';
          valB = b.situacaoCadastro || '';
          break;
        case 'nome':
        default:
          valA = a.nome || '';
          valB = b.nome || '';
          break;
      }

      return valA.localeCompare(valB, 'pt-BR', { sensitivity: 'base' }) * dir;
    });
  }, [usuariosConsolidados, filtrosAplicados, ordenacao]);

  // Cálculos de paginação
  const totalRegistros = usuariosFiltrados.length;
  const totalPaginas = Math.max(1, Math.ceil(totalRegistros / itensPorPagina));
  const paginaSegura = Math.min(paginaAtual, totalPaginas);

  const usuariosPaginados = useMemo(() => {
    const inicio = (paginaSegura - 1) * itensPorPagina;
    return usuariosFiltrados.slice(inicio, inicio + itensPorPagina);
  }, [usuariosFiltrados, paginaSegura, itensPorPagina]);

  const handleAlterarInput = (campo, valor) => {
    setFiltroInputs((prev) => ({ ...prev, [campo]: valor }));
  };

  const handlePesquisar = (e) => {
    e.preventDefault();
    setFiltrosAplicados({ ...filtroInputs });
    setPaginaAtual(1);
  };

  const handleLimparFiltros = () => {
    const estadoLimpo = {
      pesquisaGeral: '',
      nome: '',
      email: '',
      origem: '',
      perfil: '',
      pastoralUuid: '',
      cargoUuid: '',
      situacaoCadastro: '',
      emailValidado: ''
    };
    setFiltroInputs(estadoLimpo);
    setFiltrosAplicados(estadoLimpo);
    setPaginaAtual(1);
  };

  const alternarOrdenacao = (campo) => {
    setOrdenacao((prev) => ({
      campo,
      direcao: prev.campo === campo && prev.direcao === 'asc' ? 'desc' : 'asc'
    }));
  };

  const obterIniciais = (nome) => {
    if (!nome) return 'US';
    const partes = nome.trim().split(' ');
    if (partes.length >= 2) {
      return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
    }
    return nome.slice(0, 2).toUpperCase();
  };

  const renderizarBadgeSituacao = (situacao) => {
    switch (situacao) {
      case 'ATIVO':
        return <Selo cor="verde">{ROTULO_SITUACAO.ATIVO}</Selo>;
      case 'CONVITE_PENDENTE':
        return <Selo cor="ambar">{ROTULO_SITUACAO.CONVITE_PENDENTE}</Selo>;
      case 'SEM_VINCULO':
      default:
        return <Selo cor="cinza">{ROTULO_SITUACAO.SEM_VINCULO}</Selo>;
    }
  };

  const renderizarBadgeEmail = (validado) => {
    if (validado === true) return <Selo cor="verde">Validado</Selo>;
    if (validado === false) return <Selo cor="rosa">Não validado</Selo>;
    return <Selo cor="cinza">Aguardando cadastro</Selo>;
  };

  const iconeOrdenacao = (campo) => {
    if (ordenacao.campo !== campo) {
      return (
        <Icone className="h-3.5 w-3.5 text-slate-300 transition-colors group-hover:text-slate-400">
          <path d="M8 9l4-4 4 4M8 15l4 4 4-4" />
        </Icone>
      );
    }
    return (
      <Icone className="h-3.5 w-3.5 text-[#6b2142]">
        {ordenacao.direcao === 'asc' ? <path d="M12 19V5M6 11l6-6 6 6" /> : <path d="M12 5v14M6 13l6 6 6-6" />}
      </Icone>
    );
  };

  const renderizarCabecalho = (campo, rotulo) => {
    const ativo = ordenacao.campo === campo;
    return (
      <th
        scope="col"
        aria-sort={ativo ? (ordenacao.direcao === 'asc' ? 'ascending' : 'descending') : 'none'}
        className="px-4 py-3 text-xs font-semibold text-slate-600"
      >
        <button
          type="button"
          onClick={() => alternarOrdenacao(campo)}
          className="group inline-flex items-center gap-1 whitespace-nowrap rounded text-left hover:text-[#6b2142] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6b2142]"
        >
          {rotulo}
          {iconeOrdenacao(campo)}
        </button>
      </th>
    );
  };

  /* ---------------- Dados derivados apenas para exibição ---------------- */
  const nomeDaPastoral = (uuid) => {
    const p = pastorais.find((x) => String(x.uuid) === String(uuid));
    return p ? formatarTexto(p.nome) : '';
  };
  const nomeDoCargo = (uuid) => {
    const c = cargos.find((x) => String(x.uuid) === String(uuid));
    return c ? formatarTexto(c.nome) : '';
  };

  const chipsAtivos = [];
  if (filtrosAplicados.pesquisaGeral.trim()) chipsAtivos.push(['Busca', filtrosAplicados.pesquisaGeral.trim()]);
  if (filtrosAplicados.nome.trim()) chipsAtivos.push(['Nome', filtrosAplicados.nome.trim()]);
  if (filtrosAplicados.email.trim()) chipsAtivos.push(['E-mail', filtrosAplicados.email.trim()]);
  if (filtrosAplicados.pastoralUuid) chipsAtivos.push(['Pastoral', nomeDaPastoral(filtrosAplicados.pastoralUuid)]);
  if (filtrosAplicados.cargoUuid) chipsAtivos.push(['Cargo', nomeDoCargo(filtrosAplicados.cargoUuid)]);
  if (filtrosAplicados.perfil) chipsAtivos.push(['Perfil', FORMATAR_PERFIL[filtrosAplicados.perfil] || formatarTexto(filtrosAplicados.perfil)]);
  if (filtrosAplicados.origem) chipsAtivos.push(['Origem', formatarOrigem(filtrosAplicados.origem)]);
  if (filtrosAplicados.situacaoCadastro) chipsAtivos.push(['Situação', ROTULO_SITUACAO[filtrosAplicados.situacaoCadastro]]);
  if (filtrosAplicados.emailValidado !== '') {
    chipsAtivos.push(['Validação', filtrosAplicados.emailValidado === 'true' ? 'Validado' : 'Não validado']);
  }

  const qtdAvancadosPreenchidos = [
    filtroInputs.nome.trim(),
    filtroInputs.email.trim(),
    filtroInputs.perfil,
    filtroInputs.origem,
    filtroInputs.emailValidado
  ].filter((v) => v !== '').length;

  const inicioIntervalo = totalRegistros === 0 ? 0 : (paginaSegura - 1) * itensPorPagina + 1;
  const fimIntervalo = Math.min(totalRegistros, paginaSegura * itensPorPagina);

  const estadoVazio = (
    <div className="flex flex-col items-center gap-3 px-4 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#6b2142]/10 text-[#6b2142]">
        <IconeUsuarios className="h-6 w-6" />
      </span>
      <div>
        <p className="font-semibold text-slate-800">Nenhum usuário encontrado</p>
        <p className="mt-1 text-sm text-slate-600">Não há registros com os critérios informados.</p>
      </div>
      {chipsAtivos.length > 0 && (
        <button
          type="button"
          onClick={handleLimparFiltros}
          className="mt-1 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#6b2142]/15"
        >
          Limpar filtros
        </button>
      )}
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-[1680px] p-4 md:p-6">
      <div className="space-y-6 rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm md:p-7">
        {/* Cabeçalho */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#6b2142]">Gerenciamento de Usuários</h1>
            <p className="mt-1 text-sm text-slate-600">
              Consulta integrada de usuários, vínculos pastorais, cargos e situação cadastral
            </p>
          </div>

          <div className="flex items-center gap-4">
            <p className="text-sm text-slate-600" aria-live="polite">
              <strong className="text-base font-bold text-slate-900">{totalRegistros}</strong>{' '}
              {totalRegistros === 1 ? 'usuário encontrado' : 'usuários encontrados'}
            </p>
            <button
              type="button"
              onClick={carregarDados}
              disabled={loading}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#6b2142]/15 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <IconeAtualizar className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Atualizando...' : 'Atualizar'}
            </button>
          </div>
        </div>

        {/* Filtros */}
        <form onSubmit={handlePesquisar} className="space-y-4 rounded-2xl border border-slate-200/70 bg-slate-50 p-4 md:p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
            <div className="sm:col-span-2 lg:col-span-4">
              <Campo id="f-pesquisa" rotulo="Pesquisa geral">
                <div className="relative">
                  <IconeBusca className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    id="f-pesquisa"
                    type="text"
                    value={filtroInputs.pesquisaGeral}
                    onChange={(e) => handleAlterarInput('pesquisaGeral', e.target.value)}
                    placeholder="Nome, e-mail ou telefone"
                    className={`${CLASSE_CAMPO} pl-9`}
                  />
                </div>
              </Campo>
            </div>

            <div className="lg:col-span-3">
              <Campo id="f-pastoral" rotulo="Pastoral">
                <Selecao id="f-pastoral" value={filtroInputs.pastoralUuid} onChange={(e) => handleAlterarInput('pastoralUuid', e.target.value)}>
                  <option value="">Todas</option>
                  {pastorais.map((p) => (
                    <option key={p.uuid} value={p.uuid}>
                      {formatarTexto(p.nome)}
                    </option>
                  ))}
                </Selecao>
              </Campo>
            </div>

            <div className="lg:col-span-3">
              <Campo id="f-cargo" rotulo="Cargo">
                <Selecao id="f-cargo" value={filtroInputs.cargoUuid} onChange={(e) => handleAlterarInput('cargoUuid', e.target.value)}>
                  <option value="">Todos</option>
                  {cargos.map((c) => (
                    <option key={c.uuid} value={c.uuid}>
                      {formatarTexto(c.nome)}
                    </option>
                  ))}
                </Selecao>
              </Campo>
            </div>

            <div className="lg:col-span-2">
              <Campo id="f-situacao" rotulo="Situação do cadastro">
                <Selecao id="f-situacao" value={filtroInputs.situacaoCadastro} onChange={(e) => handleAlterarInput('situacaoCadastro', e.target.value)}>
                  <option value="">Todas</option>
                  <option value="ATIVO">{ROTULO_SITUACAO.ATIVO}</option>
                  <option value="CONVITE_PENDENTE">{ROTULO_SITUACAO.CONVITE_PENDENTE}</option>
                  <option value="SEM_VINCULO">{ROTULO_SITUACAO.SEM_VINCULO}</option>
                </Selecao>
              </Campo>
            </div>
          </div>

          {/* Filtros avançados */}
          {mostrarMaisFiltros && (
            <div id="filtros-avancados" className="grid grid-cols-1 gap-4 border-t border-slate-200/80 pt-4 sm:grid-cols-2 lg:grid-cols-5">
              <Campo id="f-nome" rotulo="Nome">
                <input
                  id="f-nome"
                  type="text"
                  value={filtroInputs.nome}
                  onChange={(e) => handleAlterarInput('nome', e.target.value)}
                  placeholder="Filtrar por nome"
                  className={CLASSE_CAMPO}
                />
              </Campo>

              <Campo id="f-email" rotulo="E-mail">
                <input
                  id="f-email"
                  type="text"
                  value={filtroInputs.email}
                  onChange={(e) => handleAlterarInput('email', e.target.value)}
                  placeholder="Filtrar por e-mail"
                  className={CLASSE_CAMPO}
                />
              </Campo>

              <Campo id="f-perfil" rotulo="Perfil">
                <Selecao id="f-perfil" value={filtroInputs.perfil} onChange={(e) => handleAlterarInput('perfil', e.target.value)}>
                  <option value="">Todos</option>
                  {perfisDisponiveis.map((perfil) => (
                    <option key={perfil} value={perfil}>
                      {FORMATAR_PERFIL[perfil] || formatarTexto(perfil)}
                    </option>
                  ))}
                </Selecao>
              </Campo>

              <Campo id="f-origem" rotulo="Origem">
                <Selecao id="f-origem" value={filtroInputs.origem} onChange={(e) => handleAlterarInput('origem', e.target.value)}>
                  <option value="">Todas</option>
                  {origensDisponiveis.map((orig) => (
                    <option key={orig} value={orig}>
                      {formatarOrigem(orig)}
                    </option>
                  ))}
                </Selecao>
              </Campo>

              <Campo id="f-validacao" rotulo="Validação do e-mail">
                <Selecao id="f-validacao" value={filtroInputs.emailValidado} onChange={(e) => handleAlterarInput('emailValidado', e.target.value)}>
                  <option value="">Todos</option>
                  <option value="true">Validado</option>
                  <option value="false">Não validado</option>
                </Selecao>
              </Campo>
            </div>
          )}

          {/* Ações dos filtros */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setMostrarMaisFiltros((v) => !v)}
              aria-expanded={mostrarMaisFiltros}
              aria-controls="filtros-avancados"
              className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-semibold text-[#6b2142] transition hover:bg-[#6b2142]/10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#6b2142]/15"
            >
              <IconeFiltro className="h-4 w-4" />
              {mostrarMaisFiltros ? 'Menos filtros' : 'Mais filtros'}
              {qtdAvancadosPreenchidos > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#6b2142] px-1.5 text-[11px] font-bold text-white">
                  {qtdAvancadosPreenchidos}
                </span>
              )}
              <IconeSeta className={`h-4 w-4 transition-transform ${mostrarMaisFiltros ? 'rotate-180' : ''}`} />
            </button>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleLimparFiltros}
                className="h-10 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#6b2142]/15"
              >
                Limpar filtros
              </button>
              <button
                type="submit"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#6b2142] px-6 text-sm font-semibold text-white shadow-sm shadow-[#6b2142]/25 transition hover:bg-[#581c38] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#6b2142]/30 active:scale-[0.99]"
              >
                <IconeBusca className="h-4 w-4" />
                Pesquisar
              </button>
            </div>
          </div>
        </form>

        {/* Filtros aplicados */}
        {chipsAtivos.length > 0 && (
          <div className="flex flex-wrap items-center gap-2" aria-label="Filtros aplicados">
            <span className="text-xs font-semibold text-slate-600">Filtros aplicados:</span>
            {chipsAtivos.map(([rotulo, valor]) => (
              <span
                key={`${rotulo}-${valor}`}
                className="inline-flex items-center gap-1 rounded-full bg-[#6b2142]/10 px-2.5 py-1 text-xs text-[#6b2142]"
              >
                <span className="font-semibold">{rotulo}:</span>
                <span className="max-w-[16rem] truncate">{valor}</span>
              </span>
            ))}
          </div>
        )}

        {/* Erro de comunicação */}
        {erroCarregamento && (
          <div
            role="alert"
            className="flex flex-col justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-3">
              <IconeAlerta className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
              <div>
                <p className="text-sm font-semibold text-rose-800">Falha na comunicação com o servidor</p>
                <p className="mt-0.5 text-sm text-rose-700">{erroCarregamento}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={carregarDados}
              className="self-start rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-600/30 sm:self-auto"
            >
              Tentar novamente
            </button>
          </div>
        )}

        {/* Tabela (telas médias e grandes) */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[980px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200">
                {renderizarCabecalho('nome', 'Usuário')}
                {renderizarCabecalho('email', 'Contato')}
                {renderizarCabecalho('pastoral', 'Pastoral')}
                {renderizarCabecalho('cargo', 'Cargo')}
                <th scope="col" className="px-4 py-3 text-xs font-semibold text-slate-600">Origem e perfis</th>
                {renderizarCabecalho('situacao', 'Situação do cadastro')}
                <th scope="col" className="px-4 py-3 text-xs font-semibold text-slate-600">Validação do e-mail</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan="7" className="px-4 py-3">
                      <div className="h-9 animate-pulse rounded-lg bg-slate-100" />
                    </td>
                  </tr>
                ))
              ) : erroCarregamento ? (
                <tr>
                  <td colSpan="7" className="px-4 py-12 text-center text-sm text-rose-700">
                    Não foi possível exibir os registros devido a uma falha de comunicação.
                  </td>
                </tr>
              ) : usuariosPaginados.length === 0 ? (
                <tr>
                  <td colSpan="7">{estadoVazio}</td>
                </tr>
              ) : (
                usuariosPaginados.map((user) => (
                  <tr key={user.chaveUnica} className="transition-colors hover:bg-slate-50">
                    {/* Nome + Avatar */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#6b2142]/10 text-xs font-bold text-[#6b2142]">
                          {obterIniciais(user.nome)}
                        </div>
                        <div className="min-w-0">
                          <p className="max-w-[240px] truncate font-semibold text-slate-900" title={user.nome}>
                            {user.nome}
                          </p>
                          {user.usuario && user.usuario !== '-' && (
                            <p className="max-w-[240px] truncate text-xs text-slate-500">@{user.usuario}</p>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* E-mail e Telefone */}
                    <td className="px-4 py-3">
                      {user.email ? (
                        <p className="max-w-[280px] truncate text-slate-800" title={user.email}>{user.email}</p>
                      ) : (
                        <p className="text-slate-500">E-mail não cadastrado</p>
                      )}
                      {user.telefone && <p className="text-xs text-slate-500">{user.telefone}</p>}
                    </td>

                    {/* Pastoral */}
                    <td className="px-4 py-3 text-slate-800">
                      {user.pastoralUuid ? (
                        <span className="whitespace-nowrap font-medium">{formatarTexto(user.pastoralNome)}</span>
                      ) : (
                        <Vazio texto="Sem pastoral vinculada" />
                      )}
                    </td>

                    {/* Cargo */}
                    <td className="px-4 py-3 text-slate-700">
                      {user.cargoUuid ? (
                        <span className="whitespace-nowrap">{formatarTexto(user.cargoNome)}</span>
                      ) : (
                        <Vazio texto="Sem cargo vinculado" />
                      )}
                    </td>

                    {/* Origem e Perfis */}
                    <td className="px-4 py-3">
                      <p className="text-xs font-semibold text-slate-700">{formatarOrigem(user.origem)}</p>
                      {user.perfis && user.perfis.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {user.perfis.map((p) => (
                            <span key={p} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                              {FORMATAR_PERFIL[p] || formatarTexto(p)}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>

                    {/* Situação do Cadastro */}
                    <td className="px-4 py-3">{renderizarBadgeSituacao(user.situacaoCadastro)}</td>

                    {/* Validação do E-mail */}
                    <td className="px-4 py-3">{renderizarBadgeEmail(user.validationEmail)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Lista em cartões (celular) */}
        <div className="space-y-3 md:hidden">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-xl bg-slate-100" />)
          ) : erroCarregamento ? (
            <p className="py-8 text-center text-sm text-rose-700">
              Não foi possível exibir os registros devido a uma falha de comunicação.
            </p>
          ) : usuariosPaginados.length === 0 ? (
            estadoVazio
          ) : (
            usuariosPaginados.map((user) => (
              <article key={user.chaveUnica} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#6b2142]/10 text-xs font-bold text-[#6b2142]">
                    {obterIniciais(user.nome)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">{user.nome}</p>
                    {user.usuario && user.usuario !== '-' && (
                      <p className="truncate text-xs text-slate-500">@{user.usuario}</p>
                    )}
                  </div>
                </div>

                <p className="mt-3 truncate text-sm text-slate-800">{user.email || 'E-mail não cadastrado'}</p>
                {user.telefone && <p className="text-xs text-slate-500">{user.telefone}</p>}

                <p className="mt-2 text-sm text-slate-700">
                  {user.pastoralUuid ? formatarTexto(user.pastoralNome) : 'Sem pastoral'}
                  <span className="mx-1.5 text-slate-300">·</span>
                  {user.cargoUuid ? formatarTexto(user.cargoNome) : 'Sem cargo'}
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  {renderizarBadgeSituacao(user.situacaoCadastro)}
                  {renderizarBadgeEmail(user.validationEmail)}
                </div>
              </article>
            ))
          )}
        </div>

        {/* Rodapé de Paginação */}
        {!loading && !erroCarregamento && totalRegistros > 0 && (
          <div className="flex flex-col items-center justify-between gap-4 border-t border-slate-100 pt-4 text-sm text-slate-600 sm:flex-row">
            <div className="flex items-center gap-2">
              <label htmlFor="itens-por-pagina">Exibir</label>
              <select
                id="itens-por-pagina"
                value={itensPorPagina}
                onChange={(e) => {
                  setItensPorPagina(Number(e.target.value));
                  setPaginaAtual(1);
                }}
                className="h-9 cursor-pointer rounded-lg border border-slate-200 bg-white px-2 font-semibold text-slate-800 outline-none focus:border-[#6b2142] focus:ring-4 focus:ring-[#6b2142]/15"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
              <span>por página</span>
              <span className="ml-2 hidden text-slate-500 md:inline">
                Mostrando {inicioIntervalo}–{fimIntervalo} de {totalRegistros}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="mr-2">
                Página <strong className="text-slate-900">{paginaSegura}</strong> de <strong className="text-slate-900">{totalPaginas}</strong>
              </span>
              <button
                type="button"
                onClick={() => setPaginaAtual((p) => Math.max(1, p - 1))}
                disabled={paginaSegura <= 1}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#6b2142]/15 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Anterior
              </button>
              <button
                type="button"
                onClick={() => setPaginaAtual((p) => Math.min(totalPaginas, p + 1))}
                disabled={paginaSegura >= totalPaginas}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#6b2142]/15 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Próxima
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}