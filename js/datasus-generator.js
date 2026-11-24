(function (global) {
  const CRLF = '\r\n';

  function limparNomeMedico(nome) {
    return String(nome ?? '')
      .replace(/\bpreceptor(?:a)?\b[\s\-\/:]*|[\(\[\{]\s*preceptor(?:a)?\s*[\)\]\}][\s\-\/:]*/gi, '')
      .replace(/[\(\[\{]\s*[,;]?\s*[\)\]\}]/g, '')
      .replace(/\s*[\-\/:]\s*$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function sanitizeBasic(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/\x00/g, '')
      .replace(/\r/g, ' ')
      .replace(/\n/g, ' ')
      .replace(/\t/g, ' ')
      .trim();
  }

  function sanitizeNumeric(value) {
    if (value === null || value === undefined) return '';
    let clean = String(value).trim();
    clean = clean.replace(/[\s.\-/,\\()]/g, '');
    return clean.replace(/\D/g, '');
  }

  function stripAccents(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9\s\-_/.()#]/g, '');
  }

  function formatarNum(valor, tamanho) {
    const digits = sanitizeNumeric(valor);
    const truncated = digits.length > tamanho ? digits.slice(0, tamanho) : digits;
    return truncated.padStart(tamanho, '0');
  }

  function formatarChar(valor, tamanho) {
    const clean = stripAccents(sanitizeBasic(valor)).toUpperCase();
    const output = clean.length > tamanho ? clean.slice(0, tamanho) : clean;
    return output.padEnd(tamanho, ' ');
  }

  function calcularCampoControle(listaProcedimentos, apacPrimeira) {
    let soma = Number.parseInt(sanitizeNumeric(apacPrimeira) || '0', 10) || 0;

    for (const proc of listaProcedimentos || []) {
      const codigo = sanitizeNumeric(proc?.cod || proc?.cod_procedimento || '');
      const qtd = sanitizeNumeric(proc?.qtd || proc?.qtd_padrao || '');
      if (codigo) soma += Number.parseInt(codigo, 10) || 0;
      if (qtd) soma += Number.parseInt(qtd, 10) || 0;
    }

    const controle = (soma % 1111) + 1111;
    return formatarNum(controle, 4);
  }

  function isLinhaValida(row) {
    const cpf = sanitizeNumeric(row?.cpf || '');
    const dataNascimento = sanitizeBasic(row?.data_nascimento || '');
    const dataInicio = sanitizeBasic(row?.data_inicio || row?.data_inicial || '');
    const dataFim = sanitizeBasic(row?.data_fim || row?.data_final || '');
    const dataExame = sanitizeBasic(row?.data_exame || '');
    const cid = sanitizeBasic(row?.cid || '');
    const especialidade = sanitizeBasic(row?.especialidade || row?.oci || '');
    return cpf.length === 11 && !!dataNascimento && !!dataInicio && !!dataFim && !!dataExame && !!cid && !!especialidade;
  }

  function buildCabecalho({
    competencia,
    totalApacs,
    listaProcedimentos,
    apacPrimeira,
    versao = '03.18',
    orgaoOrigem = 'SECRETARIA MUNICIPAL DE SAUDE',
    sigla = 'SECRET',
    cnpj = '47970769000104'
  }) {
    const competenciaNum = sanitizeNumeric(competencia || '');
    const total = sanitizeNumeric(totalApacs || '0');
    const orgaoDestino = 'DATASUS';
    const indicadorDestino = 'M';
    const dataGeracao = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const controle = calcularCampoControle(listaProcedimentos, apacPrimeira);

    const registro =
      '01' +
      formatarChar('#APAC', 5) +
      formatarNum(competenciaNum, 6) +
      formatarNum(total, 6) +
      formatarNum(controle, 4) +
      formatarChar(orgaoOrigem, 30) +
      formatarChar(sigla, 6) +
      formatarNum(cnpj, 14) +
      formatarChar(orgaoDestino, 40) +
      formatarChar(indicadorDestino, 1) +
      formatarNum(dataGeracao, 8) +
      formatarChar(versao, 15);

    if (registro.length !== 137) {
      throw new Error(`Registro 01 com tamanho inválido: ${registro.length} bytes (esperado 137)`);
    }

    return registro + CRLF;
  }

  function buildLaudoGeral({ competencia, apacNumero, cidPrincipal }) {
    const registro =
      '06' +
      formatarNum(competencia, 6) +
      formatarNum(apacNumero, 13) +
      formatarChar(cidPrincipal || '', 4) +
      formatarChar('', 4);

    if (registro.length !== 29) {
      throw new Error(`Registro 06 com tamanho inválido: ${registro.length} bytes (esperado 29)`);
    }

    return registro + CRLF;
  }

  function extrairCodigoExame(exameTexto, fallback = '0204060150') {
    const texto = String(exameTexto || '').trim();
    const match = texto.match(/\d{10}/);
    if (match && match[0]) return match[0];
    const fallbackDigits = sanitizeNumeric(fallback || '0204060150');
    return fallbackDigits.length >= 10 ? fallbackDigits.slice(0, 10) : '0204060150';
  }

  // NOVA LÓGICA DO TERCEIRO (MAIS ROBUSTA)
  function resolverCnesTerceiro(cnesExecutante, cnesUnidadeExame, exigeTerceiro = false) {
    if (!exigeTerceiro) return '';
    const executante = sanitizeNumeric(cnesExecutante).slice(0, 7);
    const unidadeExame = sanitizeNumeric(cnesUnidadeExame).slice(0, 7);
    if (!unidadeExame || unidadeExame === executante) return '';
    return unidadeExame;
  }

  function buildProcedimentoRegistro({ competencia, apacNumero, codProc, qtd, cboMedico, cnesTerceiro = '', observacao = '', exameTexto = '' }) {
    const codigoFinal = String(codProc || '').trim().toUpperCase() === 'DINAMICO_RX'
      ? extrairCodigoExame(exameTexto || observacao, '0204060150')
      : sanitizeNumeric(codProc || '');

    const cnesSaneado = sanitizeNumeric(cnesTerceiro || '');
    const cnesTercPosicao = cnesSaneado ? formatarNum(cnesSaneado, 7) : formatarChar('', 7);

    const registro =
      '13' +
      formatarNum(competencia, 6) +
      formatarNum(apacNumero, 13) +
      formatarNum(codigoFinal, 10) +
      formatarNum(cboMedico || '225120', 6) +
      formatarNum(qtd || 1, 7) +
      formatarChar('', 14) + 
      formatarChar('', 6) +  
      formatarChar('', 4) +  
      formatarChar('', 4) +  
      formatarChar('', 3) +  
      formatarChar('', 3) +  
      formatarChar('', 8) +  
      formatarChar('', 4) +  
      cnesTercPosicao;       

    if (registro.length !== 97) {
      throw new Error(`Registro 13 com tamanho inválido: ${registro.length} bytes (esperado 97)`);
    }

    return registro + CRLF;
  }

  function formatarDataIso(valor) {
    if (valor === null || valor === undefined || valor === '') return '';
    if (valor instanceof Date && !Number.isNaN(valor.getTime())) {
      return valor.toISOString().slice(0, 10);
    }
    if (typeof valor === 'number' && Number.isFinite(valor)) {
      const date = new Date((valor - (25567 + 2)) * 86400 * 1000);
      return !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : '';
    }

    const texto = String(valor).trim();
    if (!texto) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) return texto;
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(texto)) {
      const [dia, mes, ano] = texto.split('/');
      return `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
    }
    return '';
  }

  function calcularIdade(dataNasc, dataFim) {
    const nascimento = String(dataNasc || '').replace(/-/g, '');
    const fim = String(dataFim || '').replace(/-/g, '');
    if (nascimento.length !== 8) return 0;

    const anoNasc = Number(nascimento.slice(0, 4));
    const mesNasc = Number(nascimento.slice(4, 6));
    const diaNasc = Number(nascimento.slice(6, 8));
    const dataReferencia = fim.length === 8 ? new Date(`${fim.slice(0, 4)}-${fim.slice(4, 6)}-${fim.slice(6, 8)}`) : new Date();
    const dataNascimentoDate = new Date(anoNasc, mesNasc - 1, diaNasc);
    let idade = dataReferencia.getFullYear() - dataNascimentoDate.getFullYear();
    const mesAtual = dataReferencia.getMonth() - dataNascimentoDate.getMonth();
    if (mesAtual < 0 || (mesAtual === 0 && dataReferencia.getDate() < dataNascimentoDate.getDate())) {
      idade -= 1;
    }
    return Number.isNaN(idade) ? 0 : idade;
  }

  function mapearRacaCor(valor) {
    const texto = String(valor || '').trim().toUpperCase();
    if (!texto) return '00';
    if (['01', '02', '03', '04', '05', '99'].includes(texto)) return texto;
    if (['BRANCA', 'BRANCO'].includes(texto)) return '01';
    if (['PRETA', 'NEGRA'].includes(texto)) return '02';
    if (['PARDA', 'MESTIÇA', 'MESTICO'].includes(texto)) return '03';
    if (['AMARELA', 'ASIATICA'].includes(texto)) return '04';
    if (['INDIGENA', 'INDÍGENA'].includes(texto)) return '05';
    return '00';
  }

  function buildRegistro14({ paciente, apacNumero, competencia, codPrincipal, cboMedico, cnesTerceiro = '' }) {
    const dNasc = formatarDataIso(paciente?.data_nascimento || '').replace(/-/g, '') || '00000000';
    const dIni = formatarDataIso(paciente?.data_inicio || paciente?.data_inicial || '').replace(/-/g, '') || '00000000';
    const dFim = formatarDataIso(paciente?.data_fim || paciente?.data_final || '').replace(/-/g, '') || dIni;
    const dSol = dIni;
    const dAut = dIni;
    const dAlta = dFim;

    const nomePac = paciente?.nome || '';
    const mae = paciente?.mae || '';
    const idade = calcularIdade(dNasc, dFim);
    const nomeResp = idade >= 18 ? nomePac : (mae || nomePac);

    const cnsSolicitante = sanitizeNumeric(paciente?.cns_solicitante || paciente?.cartao_sus || '0');
    const cnsExecutante = sanitizeNumeric(paciente?.cns_executante || paciente?.cartao_sus_executante || cnsSolicitante || '0');
    const cnsAuditor = sanitizeNumeric(paciente?.cns_auditor || '704008869689864');
    const cnesSolicitante = sanitizeNumeric(paciente?.cnes_solicitante || '5778204');
    const cnesExecutante = sanitizeNumeric(paciente?.cnes_executante || paciente?.cnes_solicitante || cnesSolicitante || '5778204');
    const cpfPaciente = sanitizeNumeric(paciente?.cpf || '');
    const cepPaciente = sanitizeNumeric(paciente?.cep || '351620');
    const ruaPaciente = paciente?.rua || '';
    const bairroPaciente = paciente?.bairro || '';
    const contato = sanitizeNumeric(paciente?.contato_1 || '');
    const codigoPrincipal = sanitizeNumeric(codPrincipal || '0902010026');

    const reg =
      formatarNum('14', 2) +
      formatarNum(competencia, 6) +
      formatarNum(apacNumero, 13) +
      formatarNum('35', 2) +
      formatarNum(cnesExecutante || '5778204', 7) + 
      formatarNum(dIni, 8) +
      formatarNum(dIni, 8) +
      formatarNum(dFim, 8) +
      formatarNum('00', 2) +
      formatarNum('3', 1) +
      formatarChar(nomePac, 30) +
      formatarChar(mae, 30) +
      formatarChar(ruaPaciente, 30) +
      formatarChar(paciente?.nro || '', 5) +
      formatarChar(paciente?.complemento || '', 10) +
      formatarNum(cepPaciente || '351620', 8) +
      formatarChar('351620 ', 7) +
      formatarNum(dNasc, 8) +
      formatarChar((paciente?.sexo || 'I').slice(0, 1), 1) +
      formatarChar(paciente?.medico_solicitante || '', 30) +
      formatarNum(codigoPrincipal || '0902010026', 10) +
      formatarNum('12', 2) +
      formatarChar(dAlta, 8) +
      formatarChar(paciente?.nome_auditor || '', 30) +
      formatarChar('', 15) +
      formatarNum(cnsSolicitante || '0', 15) +
      formatarNum(cnsAuditor || '704008869689864', 15) +
      formatarChar((paciente?.cid || '').slice(0, 4), 4) +
      formatarChar('', 10) +
      formatarNum(cnesSolicitante || '5778204', 7) + 
      formatarNum(dSol, 8) +
      formatarNum(dAut, 8) +
      formatarChar('M351620001', 10) +
      formatarNum('01', 2) +
      formatarNum('0', 13) +
      formatarNum(mapearRacaCor(paciente?.raca_cor), 2) +
      formatarChar(nomeResp, 30) +
      formatarNum('010', 3) +
      formatarChar('', 4) +
      formatarNum('081', 3) +
      formatarChar(bairroPaciente, 30) +
      formatarChar(contato.slice(0, 2) || '', 2) +
      formatarChar(contato.slice(2, 11) || '', 9) +
      formatarChar(paciente?.email || '', 40) +
      formatarNum(cnsExecutante || '0', 15) +
      formatarNum(cpfPaciente || '00000000000', 11) +
      formatarChar('', 10) +
      formatarChar('N', 1) +
      formatarChar('', 2) +
      formatarChar('N', 1) +
      formatarChar('N', 1);

    if (reg.length !== 537) {
      throw new Error(`Registro 14 com tamanho inválido: ${reg.length} caracteres (esperado 537)`);
    }

    return reg + CRLF;
  }

  function buildRemessaText({ rows, competencia, versao = '03.18', orgaoOrigem = 'SECRETARIA MUNICIPAL DE SAUDE', sigla = 'SECRET', cnpj = '47970769000104', appState = null, remessaConfig = {} }) {
    const selectedRows = Array.isArray(rows) ? rows : [];
    if (!selectedRows.length) return '';
    if (!selectedRows.every(isLinhaValida)) {
      throw new Error('Não é possível gerar remessa com pacientes inválidos: CPF, datas, CID e especialidade devem estar preenchidos.');
    }

    const procedimentosDaLinha = (row, catalog) => {
      const procedures = Array.isArray(row.procedimentos)
        ? row.procedimentos
        : (catalog.procedimentos_secundarios || []);
      const codigoPrincipal = String(catalog.cod_principal || catalog.codigo_oci || '');
      return procedures.filter((item) => (
        item.tipo !== 'Principal'
        && !(codigoPrincipal && String(item.cod_procedimento || item.codigo || item.cod || '') === codigoPrincipal)
      ));
    };

    const procedimentosTotais = [];
    for (const row of selectedRows) {
      // BUSCA FRESCA DO CATÁLOGO DE ESTADO (IGNORA O CACHE DO ROW)
      const freshCatalog = (appState?.procedimentos_oci || []).find((c) => c.tipo_oci === row.oci) || row.catalog || {};
      
      const principal = { cod: freshCatalog.cod_principal || '0902010026', qtd: 1 };
      procedimentosTotais.push(principal);
      
      for (const item of procedimentosDaLinha(row, freshCatalog)) {
        const code = item.cod_procedimento || item.codigo || item.cod || '0301010072';
        const itemCode = String(code).toUpperCase() === 'DINAMICO_RX'
          ? (item.codigo_real || extrairCodigoExame(row.exame || item.nome_procedimento || item.nome || '', '0204060150'))
          : code;
        procedimentosTotais.push({
          cod: itemCode,
          qtd: item.qtd_padrao || item.quantidade || item.qtd || 1
        });
      }
    }

    const primeiraApac = sanitizeNumeric(selectedRows[0].numeracao_apac || selectedRows[0].numeracao || '');
    const header = buildCabecalho({
      competencia,
      totalApacs: selectedRows.length,
      listaProcedimentos: procedimentosTotais,
      apacPrimeira: primeiraApac,
      versao,
      orgaoOrigem: remessaConfig.orgaoOrigem || orgaoOrigem,
      sigla: remessaConfig.sigla || sigla,
      cnpj: sanitizeNumeric(remessaConfig.cnpj || cnpj || '47970769000104') || '47970769000104'
    });

    const registroLines = [header];

    for (const row of selectedRows) {
      // BUSCA FRESCA NA HORA DE MONTAR AS LINHAS
      const freshCatalog = (appState?.procedimentos_oci || []).find((c) => c.tipo_oci === row.oci) || row.catalog || {};

      const apac = sanitizeNumeric(row.numeracao_apac || row.numeracao || '');
      const medicoSolicitante = appState?.medicos?.find((item) => item.nome_completo && limparNomeMedico(item.nome_completo).toUpperCase() === limparNomeMedico(row.medico_solicitante).toUpperCase());
      const medicoExecutante = appState?.medicos?.find((item) => item.nome_completo && limparNomeMedico(item.nome_completo).toUpperCase() === limparNomeMedico(row.medico_executante || row.medico_solicitante).toUpperCase()) || medicoSolicitante;
      
      const unidadeSol = window.encontrarUnidadeAproximada ? window.encontrarUnidadeAproximada(row.unidade_solicitante, appState?.estabelecimentos) : null;
      const unidadeExec = window.encontrarUnidadeAproximada ? window.encontrarUnidadeAproximada(row.unidade_executante || row.unidade_solicitante, appState?.estabelecimentos) : null;
      const unidadeExm = window.encontrarUnidadeAproximada ? window.encontrarUnidadeAproximada(row.unidade_exame, appState?.estabelecimentos) : null;

      const cnesExecutante = unidadeExec?.cnes || row.cnes_executante || unidadeSol?.cnes || '5778204';
      const cnesUnidadeExame = unidadeExm?.cnes || row.cnes_unidade_exame || '';

      const pacienteFinal = {
        ...row,
        cns_solicitante: medicoSolicitante?.cartao_sus || row.cartao_sus || '000000000000000',
        cns_executante: medicoExecutante?.cartao_sus || row.cartao_sus_executante || medicoSolicitante?.cartao_sus || '000000000000000',
        cns_auditor: remessaConfig.medicoAuditorCns || row.cns_auditor || '704008869689864',
        cnes_solicitante: unidadeSol?.cnes || row.cnes_solicitante || '5778204',
        cnes_executante: cnesExecutante,
        cnes_unidade_exame: cnesUnidadeExame,
        nome_auditor: remessaConfig.medicoAuditorNome || row.nome_auditor || '',
        data_inicio: row.data_inicio || row.data_inicial || '',
        data_fim: row.data_fim || row.data_final || '',
        data_exame: row.data_exame || '',
        data_nascimento: row.data_nascimento || '',
        nome: row.nome || '',
        mae: row.mae || '',
        rua: row.rua || '',
        cpf: row.cpf || '',
        cep: row.cep || '',
        sexo: row.sexo || '',
        bairro: row.bairro || '',
        contato_1: row.contato || row.contato_1 || ''
      };

      registroLines.push(buildRegistro14({
        paciente: pacienteFinal,
        apacNumero: apac,
        competencia,
        codPrincipal: freshCatalog.cod_principal || '0902010026',
        cboMedico: medicoSolicitante?.cbo || row.cbo_medico || '225120',
        cnesTerceiro: ''
      }));
      registroLines.push(buildLaudoGeral({
        competencia,
        apacNumero: apac,
        cidPrincipal: row.cid || 'I10'
      }));

      const procList = [
        {
          cod: freshCatalog.cod_principal || '0902010026',
          qtd: 1,
          cnes: '',
          observacao: row.exame || '',
          exameTexto: row.exame || ''
        },
        ...(procedimentosDaLinha(row, freshCatalog).map((item) => ({
          cod: String(item.cod_procedimento || item.codigo || item.cod || '0301010072').toUpperCase() === 'DINAMICO_RX' ? (item.codigo_real || 'DINAMICO_RX') : item.cod_procedimento || item.codigo || item.cod || '0301010072',
          qtd: item.qtd_padrao || item.quantidade || item.qtd || 1,
          cnes: resolverCnesTerceiro(cnesExecutante, cnesUnidadeExame, item.is_terceiro === true || item.is_terceiro === "true" || item.exige_terceiro === true || item.exige_terceiro === "true"),
          observacao: item.nome_real || item.nome_procedimento || item.nome || row.exame || '',
          exameTexto: item.codigo_real || row.exame || item.nome_procedimento || item.nome || ''
        })))
      ];

      for (const proc of procList) {
        registroLines.push(buildProcedimentoRegistro({
          competencia,
          apacNumero: apac,
          codProc: proc.cod,
          qtd: proc.qtd,
          cboMedico: medicoExecutante?.cbo || medicoSolicitante?.cbo || row.cbo_medico || '225120',
          cnesTerceiro: proc.cnes || '',
          observacao: proc.observacao || '',
          exameTexto: proc.exameTexto || ''
        }));
      }
    }

    return registroLines.join('');
  }

  function downloadTextFile(fileName, content) {
    const blob = new Blob([content], { type: 'text/plain;charset=windows-1252' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function buildIntervalReport({ primeiraApac, ultimaApac, competencia, total }) {
    const totalReal = Number.isFinite(Number(total)) ? Number(total) : Number(sanitizeNumeric(total || '0') || 0);
    return [
      'PRIMEIRA_APAC=' + sanitizeNumeric(primeiraApac || ''),
      'ULTIMA_APAC=' + sanitizeNumeric(ultimaApac || ''),
      'COMPETENCIA=' + sanitizeNumeric(competencia || ''),
      'TOTAL=' + String(totalReal || 0)
    ].join('\r\n');
  }

  global.GestorOCI = global.GestorOCI || {};
  global.GestorOCI.DatasusGenerator = {
    CRLF,
    formatarNum,
    formatarChar,
    calcularCampoControle,
    buildCabecalho,
    buildLaudoGeral,
    buildProcedimentoRegistro,
    resolverCnesTerceiro,
    buildRegistro14,
    buildRemessaText,
    buildIntervalReport,
    downloadTextFile
  };
})(window);