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

export default function GerenciamentoUsuarios() {
  // Dados brutos carregados do backend
  const [usuariosConsolidados, setUsuariosConsolidados] = useState([]);
  const [cargos, setCargos] = useState([]);
  const [pastorais, setPastorais] = useState([]);

  // Estados de controle de requisição
  const [loading, setLoading] = useState(false);
  const [erroCarregamento, setErroCarregamento] = useState(null);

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
        return (
          <span className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-xs font-bold border border-emerald-200 whitespace-nowrap">
            Ativo
          </span>
        );
      case 'CONVITE_PENDENTE':
        return (
          <span className="px-3 py-1 bg-amber-50 text-amber-700 rounded-full text-xs font-bold border border-amber-200 whitespace-nowrap">
            Convite Pendente
          </span>
        );
      case 'SEM_VINCULO':
      default:
        return (
          <span className="px-3 py-1 bg-slate-100 text-slate-600 rounded-full text-xs font-bold border border-slate-200 whitespace-nowrap">
            Sem Vínculo Pastoral
          </span>
        );
    }
  };

  const renderizarBadgeEmail = (validado) => {
    if (validado === true) {
      return (
        <span className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-xs font-bold border border-emerald-200 whitespace-nowrap">
          Validado
        </span>
      );
    }
    if (validado === false) {
      return (
        <span className="px-3 py-1 bg-rose-50 text-rose-700 rounded-full text-xs font-bold border border-rose-200 whitespace-nowrap">
          Não Validado
        </span>
      );
    }
    return (
      <span className="px-3 py-1 bg-slate-50 text-slate-400 rounded-full text-xs font-bold border border-slate-200 whitespace-nowrap">
        Aguardando Cadastro
      </span>
    );
  };

  const iconeOrdenacao = (campo) => {
    if (ordenacao.campo !== campo) return <span className="text-slate-300 ml-1">↕</span>;
    return <span className="text-[#6b2142] ml-1">{ordenacao.direcao === 'asc' ? '↑' : '↓'}</span>;
  };

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-6 font-sans">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 md:p-8 space-y-6">
        
        {/* Cabeçalho */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 pb-4 gap-3">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-[#6b2142] tracking-wide">
              Gerenciamento de Usuários
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Consulta integrada de usuários, vínculos pastorais, cargos e situação cadastral
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="px-3.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700">
              {totalRegistros} {totalRegistros === 1 ? 'usuário encontrado' : 'usuários encontrados'}
            </span>
            <button
              type="button"
              onClick={carregarDados}
              disabled={loading}
              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Atualizando...' : 'Atualizar'}
            </button>
          </div>
        </div>

        {/* Área de Filtros */}
        <form onSubmit={handlePesquisar} className="bg-slate-50/70 border border-slate-100 rounded-2xl p-4 md:p-5 space-y-4">
          {/* Linha 1: Pesquisa Geral + Filtros Específicos de Texto */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-4">
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Pesquisa Geral
              </label>
              <input
                type="text"
                value={filtroInputs.pesquisaGeral}
                onChange={(e) => handleAlterarInput('pesquisaGeral', e.target.value)}
                placeholder="Nome, e-mail ou telefone..."
                className="w-full p-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6b2142] text-slate-700"
              />
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Nome
              </label>
              <input
                type="text"
                value={filtroInputs.nome}
                onChange={(e) => handleAlterarInput('nome', e.target.value)}
                placeholder="Filtrar por nome"
                className="w-full p-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6b2142] text-slate-700"
              />
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                E-mail
              </label>
              <input
                type="text"
                value={filtroInputs.email}
                onChange={(e) => handleAlterarInput('email', e.target.value)}
                placeholder="Filtrar por e-mail"
                className="w-full p-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6b2142] text-slate-700"
              />
            </div>
          </div>

          {/* Linha 2: Seletores Específicos */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Pastoral
              </label>
              <select
                value={filtroInputs.pastoralUuid}
                onChange={(e) => handleAlterarInput('pastoralUuid', e.target.value)}
                className="w-full p-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6b2142] cursor-pointer text-slate-700"
              >
                <option value="">Todas</option>
                {pastorais.map((p) => (
                  <option key={p.uuid} value={p.uuid}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Cargo
              </label>
              <select
                value={filtroInputs.cargoUuid}
                onChange={(e) => handleAlterarInput('cargoUuid', e.target.value)}
                className="w-full p-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6b2142] cursor-pointer text-slate-700"
              >
                <option value="">Todos</option>
                {cargos.map((c) => (
                  <option key={c.uuid} value={c.uuid}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Perfil
              </label>
              <select
                value={filtroInputs.perfil}
                onChange={(e) => handleAlterarInput('perfil', e.target.value)}
                className="w-full p-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6b2142] cursor-pointer text-slate-700"
              >
                <option value="">Todos</option>
                {perfisDisponiveis.map((perfil) => (
                  <option key={perfil} value={perfil}>
                    {FORMATAR_PERFIL[perfil] || perfil}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Origem
              </label>
              <select
                value={filtroInputs.origem}
                onChange={(e) => handleAlterarInput('origem', e.target.value)}
                className="w-full p-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6b2142] cursor-pointer text-slate-700"
              >
                <option value="">Todas</option>
                {origensDisponiveis.map((orig) => (
                  <option key={orig} value={orig}>
                    {orig}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Situação Cadastro
              </label>
              <select
                value={filtroInputs.situacaoCadastro}
                onChange={(e) => handleAlterarInput('situacaoCadastro', e.target.value)}
                className="w-full p-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6b2142] cursor-pointer text-slate-700"
              >
                <option value="">Todas</option>
                <option value="ATIVO">Ativo</option>
                <option value="CONVITE_PENDENTE">Convite Pendente</option>
                <option value="SEM_VINCULO">Sem Vínculo Pastoral</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Validação E-mail
              </label>
              <select
                value={filtroInputs.emailValidado}
                onChange={(e) => handleAlterarInput('emailValidado', e.target.value)}
                className="w-full p-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6b2142] cursor-pointer text-slate-700"
              >
                <option value="">Todos</option>
                <option value="true">Validado</option>
                <option value="false">Não Validado</option>
              </select>
            </div>
          </div>

          {/* Botões de Ação dos Filtros */}
          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-200/70">
            <button
              type="button"
              onClick={handleLimparFiltros}
              className="px-5 py-2.5 bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 font-bold rounded-xl transition-colors cursor-pointer text-sm"
            >
              Limpar Filtros
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 bg-[#6b2142] hover:bg-[#581c38] text-white font-bold rounded-xl transition-colors cursor-pointer text-sm"
            >
              Pesquisar
            </button>
          </div>
        </form>

        {/* Mensagem de Erro de Comunicação */}
        {erroCarregamento && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-rose-700">Falha na comunicação com o servidor</p>
              <p className="text-xs text-rose-600 mt-0.5">{erroCarregamento}</p>
            </div>
            <button
              type="button"
              onClick={carregarDados}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer self-start sm:self-auto"
            >
              Tentar Novamente
            </button>
          </div>
        )}

        {/* Tabela de Usuários */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="text-[11px] font-bold text-[#7ca2bc] uppercase border-b border-slate-100 tracking-wider">
                <th
                  onClick={() => alternarOrdenacao('nome')}
                  className="p-4 whitespace-nowrap cursor-pointer select-none hover:text-[#6b2142]"
                >
                  Usuário {iconeOrdenacao('nome')}
                </th>
                <th
                  onClick={() => alternarOrdenacao('email')}
                  className="p-4 whitespace-nowrap cursor-pointer select-none hover:text-[#6b2142]"
                >
                  E-mail / Telefone {iconeOrdenacao('email')}
                </th>
                <th
                  onClick={() => alternarOrdenacao('pastoral')}
                  className="p-4 whitespace-nowrap cursor-pointer select-none hover:text-[#6b2142]"
                >
                  Pastoral {iconeOrdenacao('pastoral')}
                </th>
                <th
                  onClick={() => alternarOrdenacao('cargo')}
                  className="p-4 whitespace-nowrap cursor-pointer select-none hover:text-[#6b2142]"
                >
                  Cargo {iconeOrdenacao('cargo')}
                </th>
                <th className="p-4 whitespace-nowrap">Origem / Perfis</th>
                <th
                  onClick={() => alternarOrdenacao('situacao')}
                  className="p-4 whitespace-nowrap cursor-pointer select-none hover:text-[#6b2142]"
                >
                  Situação Cadastro {iconeOrdenacao('situacao')}
                </th>
                <th className="p-4 whitespace-nowrap">Validação E-mail</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="7" className="p-10 text-center text-slate-400">
                    Carregando usuários...
                  </td>
                </tr>
              ) : erroCarregamento ? (
                <tr>
                  <td colSpan="7" className="p-10 text-center text-rose-500">
                    Não foi possível exibir os registros devido a uma falha de comunicação.
                  </td>
                </tr>
              ) : usuariosPaginados.length === 0 ? (
                <tr>
                  <td colSpan="7" className="p-12 text-center text-[#7ca2bc]">
                    Nenhum usuário encontrado com os critérios informados.
                  </td>
                </tr>
              ) : (
                usuariosPaginados.map((user) => (
                  <tr key={user.chaveUnica} className="hover:bg-slate-50/60 transition-colors">
                    {/* Nome + Avatar */}
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#6b2142] text-white font-bold text-xs flex items-center justify-center shrink-0">
                          {obterIniciais(user.nome)}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-800">{user.nome}</span>
                          {user.usuario && user.usuario !== '-' && (
                            <span className="text-xs text-slate-400">@{user.usuario}</span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* E-mail e Telefone */}
                    <td className="p-4">
                      <div className="flex flex-col">
                        <span className="text-slate-700 font-medium">
                          {user.email || 'E-mail não cadastrado'}
                        </span>
                        <span className="text-xs text-slate-500">
                          {user.telefone || 'Telefone não informado'}
                        </span>
                      </div>
                    </td>

                    {/* Pastoral */}
                    <td className="p-4 font-medium text-slate-700 whitespace-nowrap">
                      {user.pastoralNome}
                    </td>

                    {/* Cargo */}
                    <td className="p-4 text-slate-600 whitespace-nowrap">
                      {user.cargoNome}
                    </td>

                    {/* Origem e Perfis */}
                    <td className="p-4">
                      <div className="flex flex-col gap-1">
                        <span className="text-xs font-bold text-slate-600">
                          {user.origem}
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {user.perfis && user.perfis.length > 0 ? (
                            user.perfis.map((p) => (
                              <span
                                key={p}
                                className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-[11px] font-semibold"
                              >
                                {FORMATAR_PERFIL[p] || p}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-slate-400">-</span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Situação do Cadastro */}
                    <td className="p-4">
                      {renderizarBadgeSituacao(user.situacaoCadastro)}
                    </td>

                    {/* Validação do E-mail */}
                    <td className="p-4">
                      {renderizarBadgeEmail(user.validationEmail)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé de Paginação */}
        {!loading && !erroCarregamento && totalRegistros > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-100 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <span>Exibir</span>
              <select
                value={itensPorPagina}
                onChange={(e) => {
                  setItensPorPagina(Number(e.target.value));
                  setPaginaAtual(1);
                }}
                className="p-1.5 border border-slate-200 rounded-lg bg-white text-slate-700 font-bold focus:outline-none focus:ring-2 focus:ring-[#6b2142]"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
              <span>registros por página</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-slate-500 mr-2">
                Página <strong>{paginaSegura}</strong> de <strong>{totalPaginas}</strong>
              </span>
              <button
                type="button"
                onClick={() => setPaginaAtual((p) => Math.max(1, p - 1))}
                disabled={paginaSegura <= 1}
                className="px-3 py-1.5 rounded-lg border border-slate-200 font-bold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Anterior
              </button>
              <button
                type="button"
                onClick={() => setPaginaAtual((p) => Math.min(totalPaginas, p + 1))}
                disabled={paginaSegura >= totalPaginas}
                className="px-3 py-1.5 rounded-lg border border-slate-200 font-bold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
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