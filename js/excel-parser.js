(function (global) {
  const OCI_MAP = {
    CARDIO: 'CARDIOLOGIA',
    ORTO: 'ORTOPEDIA',
    RISCO: 'RISCO_CIRURGICO'
  };

  function normalizeHeader(value) {
    return String(value || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normalizeText(value) {
    if (value === null || value === undefined) return '';
    return String(value).trim();
  }

  function limparNomeMedico(nome) {
    return String(nome ?? '')
      .replace(/\bpreceptor(?:a)?\b[\s\-\/:]*|[\(\[\{]\s*preceptor(?:a)?\s*[\)\]\}][\s\-\/:]*/gi, '')
      .replace(/[\(\[\{]\s*[,;]?\s*[\)\]\}]/g, '')
      .replace(/\s*[\-\/:]\s*$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function formatarDataIso(valor) {
    if (valor === null || valor === undefined || valor === '') return '';

    if (valor instanceof Date) {
      return !Number.isNaN(valor.getTime()) ? valor.toISOString().slice(0, 10) : '';
    }

    if (typeof valor === 'number') {
      if (Number.isFinite(valor)) {
        const date = XLSX && XLSX.SSF && typeof XLSX.SSF.parse_date_code === 'function'
          ? XLSX.SSF.parse_date_code(valor)
          : null;

        if (date) {
          return new Date(date.y, date.m - 1, date.d).toISOString().slice(0, 10);
        }

        const excelEpoch = new Date((valor - (25567 + 2)) * 86400 * 1000);
        return !Number.isNaN(excelEpoch.getTime()) ? excelEpoch.toISOString().slice(0, 10) : '';
      }
      return '';
    }

    const texto = String(valor).trim();
    if (!texto) return '';

    if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) return texto;
    if (/^\d{4}\/\d{2}\/\d{2}$/.test(texto)) return texto.replace(/\//g, '-');
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(texto)) {
      const [dia, mes, ano] = texto.split('/');
      return `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
    }

    return '';
  }

  function sanitizeCpf(value) {
    return String(value || '').replace(/\D/g, '').slice(0, 11);
  }

  function sanitizeCep(value) {
    return String(value || '').replace(/\D/g, '').slice(0, 8);
  }

  function sanitizeCid(value) {
    const text = String(value || '').trim().toUpperCase();
    if (!text) return '';
    return text.replace(/\./g, '').replace(/[^A-Z0-9]/g, '').slice(0, 6);
  }

  function detectOci(value, exameTexto = '') {
    const text = String(value || '').toUpperCase();
    const exameSemAcento = String(exameTexto || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase();
    if (text.includes('CARDIO')) return 'CARDIOLOGIA';
    if (text.includes('ORTO') && (exameSemAcento.includes('0205020062') || exameSemAcento.includes('ULTRASSONOGRAFIA'))) return 'ORTOPEDIA_USG';
    if (text.includes('ORTO')) return 'ORTOPEDIA';
    if (text.includes('RISCO')) return 'RISCO_CIRURGICO';
    
    // Retorna vazio em vez de forçar Cardiologia. Isso fará a linha falhar na validação da grade.
    return '';
  }

  function resolverExameDetectado(exameTexto, oci, examesCatalogo = []) {
    if (oci === 'ORTOPEDIA_USG') {
      return '0205020062 ULTRASSONOGRAFIA DE ARTICULACAO';
    }
    if (oci === 'CARDIOLOGIA' || oci === 'RISCO_CIRURGICO') {
      return '0211020036 ELETROCARDIOGRAMA';
    }

    const texto = String(exameTexto || '').trim().toUpperCase();
    if (!texto) return '0204060150 RADIOGRAFIA DE PE / DEDOS DO PE';

    const matchDigits = texto.match(/\d{10}/);
    if (matchDigits && matchDigits[0]) {
      const encontradoPorCod = examesCatalogo.find((e) => e.cod === matchDigits[0]);
      if (encontradoPorCod) return `${encontradoPorCod.cod} ${encontradoPorCod.nome}`;
    }

    const palavras = texto.replace(/[^\w\s]/g, '').split(/\s+/).filter((p) => p.length > 2);
    let melhorExame = null;
    let maxScore = 0;

    examesCatalogo.forEach((ex) => {
      const nomeLimpo = ex.nome.toUpperCase();
      let score = 0;
      palavras.forEach((p) => {
        if (nomeLimpo.includes(p)) score += 1;
      });
      if (score > maxScore) {
        maxScore = score;
        melhorExame = ex;
      }
    });

    if (melhorExame && maxScore >= 1) {
      return `${melhorExame.cod} ${melhorExame.nome}`;
    }

    return texto;
  }

  function parseCell(cell) {
    if (cell === null || cell === undefined) return '';
    if (typeof cell === 'string') return cell.trim();
    if (typeof cell === 'number') return String(cell).trim();
    if (cell instanceof Date) return formatarDataIso(cell);
    return String(cell).trim();
  }

  function getRowValue(row, aliases) {
    for (const alias of aliases) {
      const direct = row[alias];
      if (direct !== null && direct !== undefined && String(direct).trim() !== '') {
        return direct;
      }
      const normalizedAlias = normalizeHeader(alias);
      const match = Object.entries(row).find(([key]) => normalizeHeader(key) === normalizedAlias);
      if (match) {
        const [, value] = match;
        if (value !== null && value !== undefined && String(value).trim() !== '') {
          return value;
        }
      }
    }
    return '';
  }

  function parseWorkbook(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const data = new Uint8Array(event.target.result);
          const workbook = XLSX.read(data, {
            type: 'array',
            cellDates: true,
            dateNF: 'yyyy-mm-dd'
          });
          const sheetName = workbook.SheetNames.find((name) => name.toUpperCase().includes('RELATORIO')) || workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const rows = XLSX.utils.sheet_to_json(worksheet, {
            defval: '',
            raw: false,
            cellDates: true,
            dateNF: 'yyyy-mm-dd'
          });
          resolve(rows);
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = () => reject(new Error('Erro ao ler planilha Excel.'));
      reader.readAsArrayBuffer(file);
    });
  }

  function buildParsedRows(rows = [], examesCatalogo = []) {
    if (!rows.length) return [];

    return rows.map((row, index) => {
      const normalizedRow = {};
      Object.entries(row || {}).forEach(([key, value]) => {
        normalizedRow[String(key).trim()] = parseCell(value);
      });

      const nome = getRowValue(normalizedRow, ['Nome', 'Nome do paciente', 'Paciente']) || '';
      const especialidade = getRowValue(normalizedRow, ['Especialidade', 'Especialidade/OCI', 'Especialidade ', 'Esp.']) || '';
      const cpf = sanitizeCpf(getRowValue(normalizedRow, ['CPF', 'Cpf', 'Cpf Paciente']));
      const cid = sanitizeCid(getRowValue(normalizedRow, ['CIDs', 'CID', 'CID Principal', 'Cid', 'Cids']));
      const maee = getRowValue(normalizedRow, ['Mãe', 'Mae', 'Mãe ', 'Mae ']) || '';
      const dataNascimento = formatarDataIso(getRowValue(normalizedRow, ['Data Nascimento', 'Data de Nascimento', 'Nascimento', 'Data nascimento']));
      const dataInicio = formatarDataIso(getRowValue(normalizedRow, ['Data 1  Cons.', 'Data 1 Cons.', 'Data 1 Cons', 'Data 1', 'Data Inicio']));
      const dataFim = formatarDataIso(getRowValue(normalizedRow, ['Data 2  Cons.', 'Data 2 Cons.', 'Data 2 Cons', 'Data 2', 'Data Fim']));
      const dataExame = formatarDataIso(getRowValue(normalizedRow, ['Data do Exame', 'Data do exame', 'Data Exame', 'Exame Data', 'Data_exame']));
      const sexo = String(getRowValue(normalizedRow, ['Sexo', 'Sexo paciente']) || '').trim().slice(0, 1).toUpperCase();
      const racaCor = getRowValue(normalizedRow, ['Cor ', 'Cor', 'Raca_Cor', 'Raça/Cor', 'Raca/Cor']) || '';
      const rua = getRowValue(normalizedRow, ['Rua', 'Logradouro', 'Endereco']) || '';
      const nro = getRowValue(normalizedRow, ['Nro', 'Numero', 'Número']) || '';
      const bairro = getRowValue(normalizedRow, ['Bairro', 'Bairro ', 'Bairro do paciente']) || '';
      const cep = sanitizeCep(getRowValue(normalizedRow, ['CEP', 'Cep', 'Cep paciente']));
      const contato = String(getRowValue(normalizedRow, ['Contato 1', 'Contato', 'Telefone']) || '').replace(/\D/g, '').slice(0, 11);
      const exameBruto = getRowValue(normalizedRow, ['Exame', 'Exame / Procedimento', 'Procedimento', 'Nome do exame']) || '';
      const medicoSolicitante = limparNomeMedico(getRowValue(normalizedRow, ['Médico solicitante', 'Medico solicitante', 'Profissional', 'Profissional1']) || '');
      const unidadeSolicitante = getRowValue(normalizedRow, ['Unidade solicitante', 'Unidade Solicitante', 'Unidade Solicitante ', 'Unidade']) || '';
      const medicoExecutante = limparNomeMedico(getRowValue(normalizedRow, ['Nome Médico executante', 'Profissional2', 'Medico executante', 'Médico executante']) || '');
      const unidadeExecutante = getRowValue(normalizedRow, ['Unidade Executante', 'Unidade executante', 'Unidade']) || '';
      const unidadeExame = getRowValue(normalizedRow, ['Unidade exame', 'Unidade do Exame', 'Unidade exame ']) || '';
      
      const oci = detectOci(especialidade, exameBruto);
      const exame = resolverExameDetectado(exameBruto, oci, examesCatalogo);

      return {
        id: `xlsx-${Date.now()}-${index}`,
        nome,
        cpf,
        cartao_sus: '',
        mae: maee,
        data_nascimento: dataNascimento,
        data_inicio: dataInicio,
        data_fim: dataFim,
        data_exame: dataExame,
        sexo,
        raca_cor: racaCor,
        rua,
        nro,
        bairro,
        cep,
        contato_1: contato,
        cid,
        especialidade,
        oci,
        exame,
        medico_solicitante: medicoSolicitante,
        unidade_solicitante: unidadeSolicitante,
        medico_executante: medicoExecutante,
        unidade_executante: unidadeExecutante,
        unidade_exame: unidadeExame,
        status: 'warning',
        selected: true
      };
    });
  }

  function parseUploadedExcel(file, examesCatalogo = []) {
    return parseWorkbook(file).then((rows) => buildParsedRows(rows, examesCatalogo));
  }

  global.GestorOCI = global.GestorOCI || {};
  global.GestorOCI.ExcelParser = {
    parseUploadedExcel,
    detectOci,
    normalizeText,
    buildParsedRows,
    formatarDataIso,
    resolverExameDetectado,
    limparNomeMedico
  };
})(window);