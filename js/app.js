(function () {
  const storage = window.GestorOCI.storage;
  const ui = window.GestorOCI.UI;

  const formDefinitions = {
    medico: {
      title: 'Médico',
      fields: [
        { name: 'nome_completo', label: 'Nome completo', type: 'text', required: true },
        { name: 'cartao_sus', label: 'CNS', type: 'text', required: true, validator: 'cns' },
        { name: 'cbo', label: 'CBO', type: 'text', required: true, validator: 'cbo' },
        { name: 'crm_group', label: 'CRM e Estado (UF)', type: 'crm_uf' }
      ]
    },
    estabelecimento: {
      title: 'Unidade / Estabelecimento',
      fields: [
        { name: 'nome_fantasia', label: 'Nome fantasia', type: 'text', required: true },
        { name: 'cnes', label: 'CNES', type: 'text', required: true, validator: 'cnes' },
        { name: 'municipio_ibge', label: 'Município (IBGE)', type: 'text', required: true, validator: 'ibge' }
      ]
    },
    exame: {
      title: 'Exame de Radiologia',
      fields: [
        { name: 'cod', label: 'Código SUS (10 dígitos)', type: 'text', required: true },
        { name: 'nome', label: 'Descrição do exame', type: 'text', required: true }
      ]
    },
    oci: {
      title: 'Catálogo OCI',
      fields: [
        { name: 'nome_oci', label: 'Nome da OCI', type: 'text', required: true },
        { name: 'codigo_oci', label: 'Código OCI', type: 'text', required: true },
        { name: 'especialidade', label: 'Especialidade / Tipo OCI', type: 'text', required: true },
        { name: 'lista_procedimentos', label: 'Procedimentos Obrigatórios', type: 'procedimentos', required: true },
        { name: 'idade_grupo', label: 'Limites de Idade', type: 'idade_group' },
        { name: 'cids_permitidos', label: 'CIDs Permitidos (separados por vírgula)', type: 'text', required: false, placeholder: 'Ex: I10, I11, I15' }
      ]
    }
  };

  const appState = storage.loadState(window.GestorOCI.defaultState || {});
  window.GestorOCI_CEPs = window.GestorOCI_CEPs || {};
  window.GestorOCI_Sigtap = window.GestorOCI_Sigtap || {};

  const remessaFormState = { rowId: null, draft: null };

  function generateId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
  }

  function sanitizeText(value) {
    return String(value ?? '').trim().replace(/\s+/g, ' ');
  }

  function somenteDigitos(value) {
    return String(value ?? '').replace(/\D/g, '');
  }

  function extrairCodigoExame(value) {
    return String(value ?? '').trim().match(/\d{10}/)?.[0] || somenteDigitos(value).slice(0, 10);
  }

  function limparNomeMedico(nome) {
    return String(nome ?? '')
      .replace(/\bpreceptor(?:a)?\b[\s\-\/:]*|[\(\[\{]\s*preceptor(?:a)?\s*[\)\]\}][\s\-\/:]*/gi, '')
      .replace(/[\(\[\{]\s*[,;]?\s*[\)\]\}]/g, '')
      .replace(/\s*[\-\/:]\s*$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function parseDataValidadeApac(value) {
    const raw = String(value ?? '').trim();
    let year;
    let month;
    let day;

    if (/^\d{8}$/.test(raw)) {
      year = Number(raw.slice(0, 4));
      month = Number(raw.slice(4, 6));
      day = Number(raw.slice(6, 8));
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      [year, month, day] = raw.split('-').map(Number);
    } else if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(raw)) {
      [day, month, year] = raw.split('/').map(Number);
    } else {
      return null;
    }

    const timestamp = Date.UTC(year, month - 1, day);
    const parsed = new Date(timestamp);
    if (
      parsed.getUTCFullYear() !== year ||
      parsed.getUTCMonth() !== month - 1 ||
      parsed.getUTCDate() !== day
    ) {
      return null;
    }
    return timestamp;
  }

  function normalizarNomeUnidade(value) {
    return sanitizeText(value)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9\s]/g, ' ')
      .replace(/\bFRANCA\s+SP\b|\bSP\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normalizarPrefixoFoneticamente(value) {
    return String(value || '').replace(/Z/g, 'S');
  }

  function encontrarUnidadeAproximada(nomePlanilha, listaEstabelecimentos = []) {
    const nomeNormalizado = normalizarNomeUnidade(nomePlanilha);
    if (!nomeNormalizado) return null;

    const estabelecimentos = Array.isArray(listaEstabelecimentos) ? listaEstabelecimentos : [];
    const candidatos = estabelecimentos.map((estabelecimento) => ({
      estabelecimento,
      nomeNormalizado: normalizarNomeUnidade(estabelecimento.nome_fantasia)
    })).filter((item) => item.nomeNormalizado);

    const exato = candidatos.find((item) => item.nomeNormalizado === nomeNormalizado);
    if (exato) return exato.estabelecimento;

    const tokensPlanilha = nomeNormalizado.split(' ');
    const pontuados = candidatos.map((item) => {
      const tokensCadastro = item.nomeNormalizado.split(' ');
      let pontuacao = 0;

      for (const tokenPlanilha of tokensPlanilha) {
        const tokenExato = tokensCadastro.find((tokenCadastro) => tokenCadastro === tokenPlanilha);
        if (tokenExato) {
          pontuacao += 1;
          continue;
        }

        const tokenPrefixo = tokensCadastro.find((tokenCadastro) => {
          const percentual = tokenPlanilha.length / tokenCadastro.length;
          const prefixoPlanilha = normalizarPrefixoFoneticamente(tokenPlanilha);
          const prefixoCadastro = normalizarPrefixoFoneticamente(tokenCadastro.slice(0, tokenPlanilha.length));
          const ePrefixo = percentual >= 0.7 && prefixoPlanilha === prefixoCadastro;
          const eAmbiguidadePaulista = tokenPlanilha === 'PAULISTA' && tokenCadastro === 'PAULISTANO';
          return ePrefixo && !eAmbiguidadePaulista;
        });

        if (!tokenPrefixo) return null;
        pontuacao += 0.7;
      }

      return { estabelecimento: item.estabelecimento, pontuacao };
    }).filter(Boolean);

    return pontuados.sort((a, b) => b.pontuacao - a.pontuacao)[0]?.estabelecimento || null;
  }

  function validateField(type, value) {
    const clean = sanitizeText(value);
    switch (type) {
      case 'cns':
        return /^\d{15}$/.test(clean);
      case 'cbo':
        return /^\d{6}$/.test(clean);
      case 'cnes':
        return /^\d{7}$/.test(clean);
      case 'ibge':
        return /^\d{6,7}$/.test(clean);
      default:
        return true;
    }
  }

  function isCadastroValido(row, state = appState) {
    const pendencias = [];
    const normalizar = (value) => sanitizeText(value).toUpperCase();
    const obterMedico = (nome) => (state.medicos || []).find((m) => normalizar(limparNomeMedico(m.nome_completo)) === normalizar(limparNomeMedico(nome)));
    const medSol = obterMedico(row?.medico_solicitante);
    const medExec = obterMedico(row?.medico_executante);
    if (!medSol || !medSol.crm) pendencias.push('Médico Solicitante sem CRM');
    if (!medExec || !medExec.crm) pendencias.push('Médico Executante sem CRM');
    if (!encontrarUnidadeAproximada(row?.unidade_solicitante, state.estabelecimentos)) pendencias.push('Unidade Solic. pendente');
    if (!encontrarUnidadeAproximada(row?.unidade_executante, state.estabelecimentos)) pendencias.push('Unidade Exec. pendente');
    if (!String(row?.oci || '').trim()) pendencias.push('OCI não definida');

    const cepLimpo = somenteDigitos(row?.cep || '');
    if (
      window.GestorOCI_CEPs &&
      Object.keys(window.GestorOCI_CEPs).length > 0 &&
      cepLimpo &&
      !window.GestorOCI_CEPs[cepLimpo]
    ) {
      pendencias.push('CEP Inválido/Fora da Região');
    }

    const cpfLimpo = somenteDigitos(row?.cpf || '');
    const ociAtual = normalizar(row?.oci || '');
    const gradeData = Array.isArray(state.remessaRows)
      ? state.remessaRows
      : window.GestorOCI?.State?.gradeData;
    if (
      cpfLimpo &&
      ociAtual &&
      Array.isArray(gradeData) &&
      gradeData.filter((item) => (
        somenteDigitos(item.cpf || '') === cpfLimpo &&
        normalizar(item.oci || '') === ociAtual
      )).length > 1
    ) {
      pendencias.push('CPF Duplicado na mesma OCI');
    }

    if (row?.oci) {
      const catalogo = [
        ...(Array.isArray(state.catalogo_ocis) ? state.catalogo_ocis : []),
        ...(Array.isArray(state.procedimentos_oci) ? state.procedimentos_oci : [])
      ];
      const regraOci = catalogo.find((oci) => (
        normalizar(oci.nome_oci) === normalizar(row.oci) ||
        normalizar(oci.codigo_oci || oci.cod_principal) === normalizar(row.oci) ||
        normalizar(oci.especialidade || oci.tipo_oci) === normalizar(row.oci)
      ));

      if (regraOci) {
        let idade = row.idade;
        if ((idade === undefined || idade === null || idade === '') && row.data_nascimento) {
          const nascimento = new Date(`${row.data_nascimento}T00:00:00`);
          if (!Number.isNaN(nascimento.getTime())) {
            const hoje = new Date();
            idade = hoje.getFullYear() - nascimento.getFullYear();
            if (
              hoje.getMonth() < nascimento.getMonth() ||
              (hoje.getMonth() === nascimento.getMonth() && hoje.getDate() < nascimento.getDate())
            ) idade -= 1;
          }
        }

        if (idade !== undefined && idade !== null && idade !== '') {
          const idadeNum = Number.parseInt(idade, 10);
          const idadeMinima = Number.parseInt(regraOci.idade_minima ?? 0, 10);
          const idadeMaxima = Number.parseInt(regraOci.idade_maxima ?? 131, 10);
          if (
            Number.isFinite(idadeNum) &&
            (idadeNum < idadeMinima || idadeNum > idadeMaxima)
          ) {
            pendencias.push(`Idade (${idadeNum}) incompatível com a OCI`);
          }
        }

        const cid = row.cid_principal || row.cid;
        if (cid && regraOci.cids_permitidos) {
          const cidPacienteLimpo = String(cid).replace(/\./g, '');
          const cidsAceitos = String(regraOci.cids_permitidos).split(',').map((item) => normalizar(String(item).replace(/\./g, '')));
          if (cidsAceitos.length > 0 && !cidsAceitos.includes(normalizar(cidPacienteLimpo))) {
            pendencias.push(`CID ${cid} incompatível com a OCI`);
          }
        }

        const procedimentosOci = Array.isArray(regraOci.lista_procedimentos)
          ? regraOci.lista_procedimentos
          : (Array.isArray(regraOci.procedimentos_secundarios) ? regraOci.procedimentos_secundarios : []);
        const examesOrtopedia = Array.isArray(state.exames_ortopedia) ? state.exames_ortopedia : [];
        const obterCodigo = (procedimento) => procedimento.codigo || procedimento.cod_procedimento || procedimento.cod || '';
        const temDinamico = procedimentosOci.some((procedimento) => (
          String(obterCodigo(procedimento)).toUpperCase() === 'DINAMICO_RX'
        ));
        const procedimentosSalvos = Array.isArray(row.procedimentos_salvos)
          ? row.procedimentos_salvos
          : row.procedimentos;

        if (Array.isArray(procedimentosSalvos)) {
          const rxSalvo = procedimentosSalvos.find((procedimento) => (
            String(obterCodigo(procedimento)).toUpperCase() === 'DINAMICO_RX'
          ));
          const codigoRxSalvo = somenteDigitos(rxSalvo?.codigo_real || '');
          const rxPendente = temDinamico && (
            !codigoRxSalvo ||
            !examesOrtopedia.some((exame) => (
              somenteDigitos(exame.codigo || exame.cod) === codigoRxSalvo
            ))
          );
          if (rxPendente) pendencias.push('Raio-X obrigatório não selecionado');
        } else {
          if (row.exame) {
            const exameLimpo = extrairCodigoExame(row.exame);
            const isObrig = procedimentosOci.some((procedimento) => (
              somenteDigitos(obterCodigo(procedimento)) === exameLimpo
            ));
            const isRxValido = temDinamico && examesOrtopedia.some((exame) => (
              somenteDigitos(exame.codigo || exame.cod) === exameLimpo
            ));

            if (!isObrig && !isRxValido) {
              pendencias.push(`Exame da planilha (${row.exame}) incompatível c/ a OCI`);
            }
          }

          if (temDinamico) {
            const exameLimpo = extrairCodigoExame(row.exame || '');
            const isRxValido = examesOrtopedia.some((exame) => (
              somenteDigitos(exame.codigo || exame.cod) === exameLimpo
            ));
            if (!isRxValido) pendencias.push('Raio-X obrigatório pendente');
          }
        }
      }
    }

    const inicioValidade = parseDataValidadeApac(
      row?.data_inicio_validade || row?.data_inicio || row?.data_inicial
    );
    const fimValidade = parseDataValidadeApac(
      row?.data_fim_validade || row?.data_fim || row?.data_final
    );
    if (inicioValidade !== null && fimValidade !== null) {
      const diffDias = Math.ceil(Math.abs(fimValidade - inicioValidade) / (1000 * 60 * 60 * 24));
      if (diffDias > 93) {
        pendencias.push('APAC vencida (> 3 meses)');
      }
    }

    row._pendencias = pendencias;
    return pendencias.length === 0;
  }

  function isLinhaValida(row) {
    const cpf = String(row?.cpf || '').replace(/\D/g, '');
    const dataNascimento = String(row?.data_nascimento || '').trim();
    const dataInicio = String(row?.data_inicio || row?.data_inicial || '').trim();
    const dataFim = String(row?.data_fim || row?.data_final || '').trim();
    const dataExame = String(row?.data_exame || '').trim();
    const cid = String(row?.cid || '').trim();
    const especialidade = String(row?.especialidade || row?.oci || '').trim();

    return cpf.length === 11 && !!dataNascimento && !!dataInicio && !!dataFim && !!dataExame && !!cid && !!especialidade;
  }

  function statusDaLinha(row) {
    if (!isCadastroValido(row)) return 'invalid';
    return isLinhaValida(row) ? 'valid' : 'warning';
  }

  function linhasVisiveis() {
    const filtro = appState.remessaFilter || 'all';
    return (appState.remessaRows || []).filter((row) => {
      if (filtro === 'valid') return row.status === 'valid';
      if (filtro === 'alert') return row.status === 'warning' || row.status === 'invalid';
      if (['CARDIOLOGIA', 'ORTOPEDIA', 'ORTOPEDIA_USG', 'RISCO_CIRURGICO'].includes(filtro)) return row.oci === filtro;
      return true;
    });
  }

  function persistAndRender() {
    appState.remessaRows = (appState.remessaRows || []).map((row) => {
      const status = statusDaLinha(row);
      return { ...row, status };
    });
    storage.saveToBackend(appState);
    ui.renderAll(appState);
  }

  function openModal(modalId, config = {}) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');

    const title = document.getElementById('modal-title');
    if (title && config.title) {
      title.textContent = config.title;
    }
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.classList.add('hidden');
    modal.setAttribute('aria-hidden', 'true');
    const form = document.getElementById('dynamic-form');
    if (form) form.innerHTML = '';
  }

  function buildForm(definitionKey, record = null) {
    const definition = formDefinitions[definitionKey];
    if (!definition) return;

    const form = document.getElementById('dynamic-form');
    if (!form) return;

    form.innerHTML = '';

    const fields = definition.fields.map((field) => {
      const legacyValues = {
        codigo_oci: record?.cod_principal,
        especialidade: record?.tipo_oci
      };
      const currentValue = record
        ? (record[field.name] ?? legacyValues[field.name] ?? field.defaultValue ?? '')
        : (field.defaultValue ?? '');
      const requiredFlag = field.required ? 'required' : '';

      if (field.type === 'crm_uf') {
        const valCrm = record ? (record.crm || '') : '';
        const valUf = record ? (record.uf_crm || 'SP') : 'SP';
        const ufs = ['SP', 'MG', 'RJ', 'ES', 'PR', 'SC', 'RS', 'MS', 'MT', 'GO', 'DF', 'BA', 'PE', 'CE', 'RN', 'PB', 'AL', 'SE', 'PI', 'MA', 'PA', 'AM', 'AP', 'RR', 'RO', 'AC', 'TO'];
        const options = ufs.map(uf => `<option value="${uf}" ${valUf === uf ? 'selected' : ''}>${uf}</option>`).join('');
        return `
          <label style="display: flex; flex-direction: column;">
            <span>${field.label}</span>
            <div style="display: flex; gap: 8px;">
              <input name="crm" type="text" value="${ui.escapeHtml(valCrm)}" placeholder="Apenas números" required style="flex: 2;" />
              <select name="uf_crm" required style="flex: 1;">${options}</select>
            </div>
          </label>
        `;
      }

      if (field.type === 'idade_group') {
        const min = record ? (record.idade_minima ?? 0) : 0;
        const max = record ? (record.idade_maxima ?? 131) : 131;
        return `
          <label style="display: flex; flex-direction: column;">
            <span>${field.label}</span>
            <div style="display: flex; gap: 8px;">
              <input name="idade_minima" type="number" min="0" value="${ui.escapeHtml(min)}" placeholder="Min" style="flex: 1;" />
              <input name="idade_maxima" type="number" min="0" value="${ui.escapeHtml(max)}" placeholder="Max" style="flex: 1;" />
            </div>
          </label>
        `;
      }

      if (field.type === 'procedimentos') {
        const procedimentos = record?.lista_procedimentos || record?.procedimentos_secundarios || [];
        const value = (Array.isArray(procedimentos) ? procedimentos : []).map((procedure) => (
          `${procedure.codigo || procedure.cod_procedimento || ''} | ${procedure.nome || procedure.nome_procedimento || ''} | ${procedure.quantidade ?? procedure.qtd_padrao ?? 1}`
        )).join('\n');
        return `
          <label>
            <span>${field.label}</span>
            <textarea name="${field.name}" rows="5" required placeholder="Um por linha: código | nome | quantidade">${ui.escapeHtml(value)}</textarea>
          </label>
        `;
      }

      if (field.type === 'select') {
        return `
          <label>
            <span>${field.label}</span>
            <select name="${field.name}" ${requiredFlag}>
              ${field.options.map((option) => `<option value="${option}" ${String(currentValue) === option ? 'selected' : ''}>${option}</option>`).join('')}
            </select>
          </label>
        `;
      }

      return `
        <label>
          <span>${field.label}</span>
          <input name="${field.name}" type="${field.type || 'text'}" value="${ui.escapeHtml(currentValue)}" ${requiredFlag}
            ${field.placeholder ? `placeholder="${ui.escapeHtml(field.placeholder)}"` : ''}
            ${field.min !== undefined ? `min="${ui.escapeHtml(field.min)}"` : ''}
            ${field.step !== undefined ? `step="${ui.escapeHtml(field.step)}"` : ''} />
        </label>
      `;
    }).join('');

    form.innerHTML = `
      <div class="form-grid">
        ${fields}
      </div>
      <div class="form-actions">
        <button type="submit" class="primary-btn">Salvar</button>
      </div>
    `;

    form.dataset.entity = definitionKey;
    if (record && record.id) {
      form.dataset.recordId = record.id;
    }
  }

  function handleDynamicSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const entity = form.dataset.entity;
    const recordId = form.dataset.recordId;
    const formData = new FormData(form);

    const data = {};
    let valid = true;

    for (const [key, value] of formData.entries()) {
      const fieldDefinition = formDefinitions[entity].fields.find((field) => field.name === key);
      const cleanValue = sanitizeText(value);
      if (fieldDefinition?.required && !cleanValue) {
        ui.showToast('error', `O campo ${fieldDefinition.label} é obrigatório.`);
        valid = false;
        break;
      }

      if (fieldDefinition?.validator && !validateField(fieldDefinition.validator, cleanValue)) {
        ui.showToast('error', `Formato inválido para ${fieldDefinition.label}.`);
        valid = false;
        break;
      }

      if (fieldDefinition?.type === 'procedimentos') {
        const linhas = String(value).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
        const procedimentos = [];
        for (const linha of linhas) {
          const [codigo, nome, quantidade = '1'] = linha.split('|').map((part) => part.trim());
          const qtd = Number(quantidade);
          if (!codigo || !nome || !Number.isInteger(qtd) || qtd < 1) {
            ui.showToast('error', 'Informe cada procedimento no formato código | nome | quantidade.');
            valid = false;
            break;
          }
          const existentes = appState.procedimentos_oci.find((item) => item.id === recordId)?.procedimentos_secundarios || [];
          const existente = existentes.find((item) => String(item.cod_procedimento || item.codigo) === codigo);
          procedimentos.push({
            ...existente,
            cod_procedimento: codigo,
            nome_procedimento: nome,
            qtd_padrao: qtd
          });
        }
        if (!valid) break;
        data[key] = procedimentos;
        continue;
      }

      if (key === 'idade_minima' || key === 'idade_maxima') {
        const idade = Number(cleanValue);
        if (!Number.isInteger(idade) || idade < 0) {
          ui.showToast('error', 'Os limites de idade devem ser números inteiros não negativos.');
          valid = false;
          break;
        }
        data[key] = idade;
        continue;
      }

      if (fieldDefinition?.type === 'number') {
        const numberValue = cleanValue === '' ? (fieldDefinition.defaultValue ?? '') : Number(cleanValue);
        if (numberValue !== '' && (!Number.isInteger(numberValue) || numberValue < (fieldDefinition.min ?? Number.NEGATIVE_INFINITY))) {
          ui.showToast('error', `Valor inválido para ${fieldDefinition.label}.`);
          valid = false;
          break;
        }
        data[key] = numberValue;
      } else {
        data[key] = cleanValue;
      }
    }

    if (!valid) return;

    if (entity === 'oci' && data.idade_minima > data.idade_maxima) {
      ui.showToast('error', 'A idade mínima não pode ser maior que a idade máxima.');
      return;
    }

    if (entity === 'medico') {
      if (recordId) {
        const index = appState.medicos.findIndex((entry) => entry.id === recordId);
        if (index >= 0) appState.medicos[index] = { ...appState.medicos[index], ...data };
      } else {
        appState.medicos.push({ id: generateId('med'), ...data });
      }
    }

    if (entity === 'estabelecimento') {
      if (recordId) {
        const index = appState.estabelecimentos.findIndex((entry) => entry.id === recordId);
        if (index >= 0) appState.estabelecimentos[index] = { ...appState.estabelecimentos[index], ...data };
      } else {
        appState.estabelecimentos.push({ id: generateId('estab'), ...data });
      }
    }

    if (entity === 'oci') {
      const index = appState.procedimentos_oci.findIndex((entry) => entry.id === recordId);
      if (index >= 0) {
        const registro = appState.procedimentos_oci[index];
        appState.procedimentos_oci[index] = {
          ...registro,
          ...data,
          nome_oci: data.nome_oci,
          codigo_oci: data.codigo_oci,
          cod_principal: data.codigo_oci,
          especialidade: data.especialidade,
          tipo_oci: data.especialidade,
          lista_procedimentos: data.lista_procedimentos,
          procedimentos_secundarios: data.lista_procedimentos
        };
      }
    }

    if (entity === 'medico' || entity === 'estabelecimento') {
      appState.remessaRows = (appState.remessaRows || []).map((row) => ({
        ...row,
        status: statusDaLinha(row)
      }));
      persistAndRender();
      closeModal('modal-registro');
      ui.showToast('success', 'Registro salvo com sucesso.');
      return;
    }

    if (entity === 'oci') {
      persistAndRender();
      closeModal('modal-registro');
      ui.showToast('success', 'OCI salva com sucesso.');
      return;
    }

    if (entity === 'exame') {
      if (recordId) {
        const index = appState.exames_ortopedia.findIndex((entry) => entry.id === recordId);
        if (index >= 0) appState.exames_ortopedia[index] = { ...appState.exames_ortopedia[index], ...data };
      } else {
        appState.exames_ortopedia.push({ id: generateId('rx'), ...data });
      }
    }

    appState.remessaRows = (appState.remessaRows || []).map((row) => ({
      ...row,
      status: statusDaLinha(row)
    }));

    persistAndRender();
    closeModal('modal-registro');
    ui.showToast('success', 'Registro salvo com sucesso.');
  }

  function routeAction(type, id) {
    if (type === 'procedimento') {
      const record = appState.procedimentos_oci.find((entry) => entry.id === id);
      if (!record) return;
      openModal('modal-registro', { title: 'Editar OCI' });
      buildForm('oci', record);
      const form = document.getElementById('dynamic-form');
      if (form) form.addEventListener('submit', handleDynamicSubmit, { once: true });
      return;
    }

    if (type === 'medico') {
      const record = appState.medicos.find((entry) => entry.id === id);
      if (!record) return;
      openModal('modal-registro', { title: 'Editar médico' });
      buildForm('medico', record);
      const form = document.getElementById('dynamic-form');
      if (form) form.addEventListener('submit', handleDynamicSubmit, { once: true });
      return;
    }

    if (type === 'estabelecimento') {
      const record = appState.estabelecimentos.find((entry) => entry.id === id);
      if (!record) return;
      openModal('modal-registro', { title: 'Editar estabelecimento' });
      buildForm('estabelecimento', record);
      const form = document.getElementById('dynamic-form');
      if (form) form.addEventListener('submit', handleDynamicSubmit, { once: true });
      return;
    }

    if (type === 'exame') {
      const record = appState.exames_ortopedia.find((entry) => entry.id === id);
      if (!record) return;
      openModal('modal-registro', { title: 'Editar exame de radiologia' });
      buildForm('exame', record);
      const form = document.getElementById('dynamic-form');
      if (form) form.addEventListener('submit', handleDynamicSubmit, { once: true });
      return;
    }

    if (type === 'numeracao') {
      const index = appState.numeracoes_apac.lista.indexOf(id);
      if (index >= 0) {
        appState.numeracoes_apac.lista.splice(index, 1);
        persistAndRender();
        ui.showToast('success', 'Numeração removida.');
      }
    }
  }

  function handleDelete(type, id) {
    if (type === 'procedimento') {
      appState.procedimentos_oci = appState.procedimentos_oci.filter((entry) => entry.id !== id);
    }
    if (type === 'medico') {
      appState.medicos = appState.medicos.filter((entry) => entry.id !== id);
    }
    if (type === 'estabelecimento') {
      appState.estabelecimentos = appState.estabelecimentos.filter((entry) => entry.id !== id);
    }
    if (type === 'exame') {
      appState.exames_ortopedia = appState.exames_ortopedia.filter((entry) => entry.id !== id);
    }
    if (type === 'numeracao') {
      appState.numeracoes_apac.lista = appState.numeracoes_apac.lista.filter((entry) => entry !== id);
    }

    appState.remessaRows = (appState.remessaRows || []).map((row) => ({
      ...row,
      status: statusDaLinha(row)
    }));

    persistAndRender();
    ui.showToast('success', 'Registro removido.');
  }

  function bindTabs() {
    const tabs = document.querySelectorAll('.tab-button');
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        tabs.forEach((btn) => btn.classList.toggle('active', btn === tab));
        document.querySelectorAll('.tab-panel').forEach((panel) => {
          panel.classList.toggle('active', panel.id === `tab-${tab.dataset.tab}`);
        });
      });
    });

    const subtabs = document.querySelectorAll('.subtab-button');
    subtabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        subtabs.forEach((btn) => btn.classList.toggle('active', btn === tab));
        document.querySelectorAll('.subtab-panel').forEach((panel) => {
          panel.classList.toggle('active', panel.id === `subtab-${tab.dataset.subtab}`);
        });
      });
    });

    document.querySelectorAll('[data-remessa-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.remessaTab;
        document.querySelectorAll('[data-remessa-tab]').forEach((btn) => btn.classList.toggle('active', btn === tab));
        document.querySelectorAll('[data-remessa-panel]').forEach((panel) => {
          panel.classList.toggle('active', panel.dataset.remessaPanel === target);
        });
      });
    });

  }

  function normalizeRemessaRow(row) {
    const oci = row.oci || '';
    const status = row.status === 'valid' ? 'valid' : 'warning';
    return {
      ...row,
      id: row.id || generateId('row'),
      selected: !!row.selected,
      oci,
      status,
      nome: sanitizeText(row.nome),
      cpf: sanitizeText(row.cpf),
      medico_solicitante: limparNomeMedico(row.medico_solicitante),
      medico_executante: limparNomeMedico(row.medico_executante),
      unidade_solicitante: sanitizeText(row.unidade_solicitante),
      exame: sanitizeText(row.exame),
      observacoes: sanitizeText(row.observacoes || '')
    };
  }

  function processExcelImport(file) {
    if (!file || !window.GestorOCI.ExcelParser) {
      ui.showToast('error', 'Parser do Excel não está disponível.');
      return;
    }

    window.GestorOCI.ExcelParser.parseUploadedExcel(file, appState.exames_ortopedia)
      .then((rows) => {
        if (!rows.length) {
          ui.showToast('warning', 'Nenhuma linha válida foi encontrada na planilha.');
          return;
        }

        appState.remessaRows = rows.map(normalizeRemessaRow).map((row) => {
          const unidadeSolicitante = encontrarUnidadeAproximada(row.unidade_solicitante, appState.estabelecimentos);
          const unidadeExecutante = encontrarUnidadeAproximada(row.unidade_executante, appState.estabelecimentos);
          const unidadeExame = encontrarUnidadeAproximada(row.unidade_exame, appState.estabelecimentos);
          const vinculada = {
            ...row,
            unidade_solicitante: unidadeSolicitante?.nome_fantasia || row.unidade_solicitante,
            unidade_executante: unidadeExecutante?.nome_fantasia || row.unidade_executante,
            unidade_exame: unidadeExame?.nome_fantasia || row.unidade_exame
          };
          return {
            ...vinculada,
            status: statusDaLinha(vinculada),
            selected: true
          };
        });
        appState.remessaFilter = 'all';
        persistAndRender();
        ui.showToast('success', `${appState.remessaRows.length} linha(s) importadas com sucesso.`);
      })
      .catch((error) => {
        console.error(error);
        ui.showToast('error', 'Não foi possível ler a planilha. Verifique o formato do arquivo.');
      });
  }

  function consumirNumeracoes(qtd) {
    const fila = [...(appState.numeracoes_apac?.lista || [])];
    if (fila.length < qtd) {
      return [];
    }

    const usados = fila.splice(0, qtd);
    appState.numeracoes_apac.lista = fila;
    return usados;
  }

  function gerarRemessaDatasus() {
    const selecionados = (appState.remessaRows || []).filter((row) => row.selected);
    if (!selecionados.length) {
      ui.showToast('error', 'Selecione ao menos um paciente para gerar a remessa.');
      return;
    }

    const totalNecessario = selecionados.length;
    const cadastrosInvalidos = selecionados.filter((row) => !isCadastroValido(row));
    if (cadastrosInvalidos.length) {
      ui.showToast('error', `Atenção: ${cadastrosInvalidos.length} paciente(s) possuem pendências bloqueantes. Corrija-as (vermelho na tabela) antes de faturar.`);
      return;
    }

    const disponiveis = appState.numeracoes_apac?.lista?.length || 0;
    if (disponiveis < totalNecessario) {
      ui.showToast('error', `Numerações insuficientes: há ${disponiveis}, mas são necessárias ${totalNecessario}.`);
      return;
    }

    const numUsadas = consumirNumeracoes(totalNecessario);
    const generator = window.GestorOCI.DatasusGenerator;

    const rows = selecionados.map((row, index) => {
      const catalog = appState.procedimentos_oci.find((item) => item.tipo_oci === row.oci) || appState.procedimentos_oci[0] || {};
      const numeracao = numUsadas[index] || row.numeracao_apac || '0000000000000';
      const medicoSolicitante = appState.medicos.find((item) => item.nome_completo && limparNomeMedico(item.nome_completo).toUpperCase() === limparNomeMedico(row.medico_solicitante).toUpperCase());
      const medicoExecutante = appState.medicos.find((item) => item.nome_completo && limparNomeMedico(item.nome_completo).toUpperCase() === limparNomeMedico(row.medico_executante || row.medico_solicitante).toUpperCase()) || medicoSolicitante;
      const unidadeSolicitante = encontrarUnidadeAproximada(row.unidade_solicitante, appState.estabelecimentos);
      const unidadeExecutante = encontrarUnidadeAproximada(row.unidade_executante || row.unidade_solicitante, appState.estabelecimentos) || unidadeSolicitante;
      const unidadeExame = encontrarUnidadeAproximada(row.unidade_exame, appState.estabelecimentos);
      
      const cnesExecutante = unidadeExecutante?.cnes || row.cnes_executante || unidadeSolicitante?.cnes || '5778204';
      const cnesUnidadeExame = unidadeExame?.cnes || row.cnes_unidade_exame || '';
      const exigeTerceiro = (catalog.procedimentos_secundarios || []).some((item) => item.exige_terceiro);

      return {
        ...row,
        numeracao_apac: numeracao,
        numeracao: numeracao,
        catalog,
        cns_solicitante: medicoSolicitante?.cartao_sus || row.cartao_sus || '000000000000000',
        cns_executante: medicoExecutante?.cartao_sus || row.cartao_sus_executante || medicoSolicitante?.cartao_sus || '000000000000000',
        cnes_solicitante: unidadeSolicitante?.cnes || row.cnes_solicitante || '5778204',
        cnes_executante: cnesExecutante,
        cnes_unidade_exame: cnesUnidadeExame,
        cnes_terceiro: window.GestorOCI.DatasusGenerator.resolverCnesTerceiro(cnesExecutante, cnesUnidadeExame, exigeTerceiro),
        cbo_medico: medicoSolicitante?.cbo || row.cbo_medico || '225120'
      };
    });

    const config = appState.remessaConfig || {};
    const competencia = String(config.competencia || new Date().toISOString().slice(0, 7).replace('-', ''));
    const versao = config.versao || '03.18';
    const orgaoOrigem = config.orgaoOrigem || 'SECRETARIA MUNICIPAL DE SAUDE';
    const sigla = config.sigla || 'SECRET';
    const cnpj = config.cnpj || '47970769000104';
    const auditor = appState.medicos.find((item) => item.id === config.medicoAuditor) || appState.medicos[0] || {};
    const medicoAuditorNome = auditor?.nome_completo || '';
    const medicoAuditorCns = auditor?.cartao_sus || '704008869689864';

    const arquivo = generator.buildRemessaText({
      rows,
      competencia,
      versao,
      orgaoOrigem,
      sigla,
      cnpj,
      appState,
      remessaConfig: { orgaoOrigem, sigla, cnpj, medicoAuditorNome, medicoAuditorCns }
    });

    const primeira = rows[0]?.numeracao_apac || '';
    const ultima = rows[rows.length - 1]?.numeracao_apac || '';
    const intervalo = generator.buildIntervalReport({ primeiraApac: primeira, ultimaApac: ultima, competencia, total: rows.length });

    generator.downloadTextFile(`remessa_oci_${competencia}.txt`, arquivo);
    generator.downloadTextFile(`intervalo_apac_${competencia}.txt`, intervalo);

    appState.historico_remessas = Array.isArray(appState.historico_remessas) ? appState.historico_remessas : [];
    appState.historico_remessas.unshift({
      id: `hist-${Date.now()}`,
      dataHora: new Date().toLocaleString('pt-BR'),
      competencia,
      total: rows.length,
      primeira: primeira,
      ultima: ultima,
      intervalo: `${primeira} até ${ultima}`,
      numeracoes: rows.map((row) => row.numeracao_apac),
      remessaArquivo: `remessa_oci_${competencia}.txt`
    });

    persistAndRender();
    ui.showToast('success', `Remessa gerada com sucesso para ${rows.length} APAC(s).`);

    const summary = document.getElementById('remessa-summary-content');
    if (summary) {
      summary.innerHTML = `
        <li><strong>APACs processadas:</strong> ${rows.length}</li>
        <li><strong>Primeira APAC:</strong> ${primeira}</li>
        <li><strong>Última APAC:</strong> ${ultima}</li>
        <li><strong>Competência:</strong> ${competencia}</li>
      `;
    }
    openModal('modal-remessa-summary');
  }

  function bindGlobalEvents() {
    document.getElementById('trigger-upload')?.addEventListener('click', () => {
      document.getElementById('xlsx-input')?.click();
    });

    const dropzone = document.getElementById('dropzone');
    if (dropzone) {
      dropzone.addEventListener('dragover', (event) => {
        event.preventDefault();
        dropzone.classList.add('dragover');
      });
      dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
      dropzone.addEventListener('drop', (event) => {
        event.preventDefault();
        dropzone.classList.remove('dragover');
        const files = event.dataTransfer?.files || [];
        if (files.length) {
          processExcelImport(files[0]);
        }
      });
      dropzone.addEventListener('click', () => document.getElementById('xlsx-input')?.click());
    }

    document.getElementById('xlsx-input')?.addEventListener('change', (event) => {
      const file = event.target.files?.[0];
      if (file) {
        processExcelImport(file);
        event.target.value = '';
      }
    });

    document.getElementById('btn-baixar-modelo')?.addEventListener('click', async () => {
      let url = '';
      try {
        const response = await fetch('data/modelo_oficial.xlsx');
        if (!response.ok) throw new Error(`Arquivo modelo indisponível: ${response.status}`);

        const arquivo = await response.blob();
        const blob = new Blob([arquivo], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'modelo_oficial.xlsx';
        document.body.appendChild(link);
        link.click();
        link.remove();
        ui.showToast('success', 'Planilha modelo baixada com sucesso.');
      } catch (error) {
        console.error(error);
        ui.showToast('error', 'Não foi possível baixar a planilha modelo oficial.');
      } finally {
        if (url) URL.revokeObjectURL(url);
      }
    });

    document.querySelectorAll('[data-filter]').forEach((button) => {
      button.addEventListener('click', () => {
        const filter = button.dataset.filter;
        appState.remessaFilter = filter;
        document.querySelectorAll('[data-filter]').forEach((item) => item.classList.toggle('active', item === button));
        ui.renderRemessaTable(appState, filter);
      });
    });

    document.getElementById('btn-nova-apac')?.addEventListener('click', () => {
      const linha = ui.abrirNovaApacManual(appState);
      remessaFormState.rowId = linha.id;
      remessaFormState.draft = linha;
    });

    document.getElementById('btn-selecionar-todos')?.addEventListener('click', () => {
      const visiveis = linhasVisiveis();
      const idsVisiveis = new Set(visiveis.map((row) => row.id));
      const shouldSelect = visiveis.some((row) => !row.selected);
      appState.remessaRows = (appState.remessaRows || []).map((row) => idsVisiveis.has(row.id) ? { ...row, selected: shouldSelect } : row);
      persistAndRender();
    });

    document.getElementById('master-checkbox')?.addEventListener('change', (event) => {
      const idsVisiveis = new Set(linhasVisiveis().map((row) => row.id));
      appState.remessaRows = (appState.remessaRows || []).map((row) => idsVisiveis.has(row.id) ? { ...row, selected: !!event.target.checked } : row);
      persistAndRender();
    });

    document.addEventListener('change', (event) => {
      const input = event.target.closest('.row-checkbox');
      if (!input) return;
      const rowId = input.dataset.rowId;
      appState.remessaRows = (appState.remessaRows || []).map((row) => row.id === rowId ? { ...row, selected: !!input.checked } : row);
      persistAndRender();
    });

    document.querySelectorAll('[data-open-modal]').forEach((button) => {
      button.addEventListener('click', () => {
        const modalKey = button.dataset.openModal;
        if (modalKey === 'medico-form') {
          openModal('modal-registro', { title: 'Novo médico' });
          buildForm('medico');
          const form = document.getElementById('dynamic-form');
          if (form) form.addEventListener('submit', handleDynamicSubmit, { once: true });
        }

        if (modalKey === 'estabelecimento-form') {
          openModal('modal-registro', { title: 'Novo estabelecimento' });
          buildForm('estabelecimento');
          const form = document.getElementById('dynamic-form');
          if (form) form.addEventListener('submit', handleDynamicSubmit, { once: true });
        }

        if (modalKey === 'exame-form') {
          openModal('modal-registro', { title: 'Novo exame de radiologia' });
          buildForm('exame');
          const form = document.getElementById('dynamic-form');
          if (form) form.addEventListener('submit', handleDynamicSubmit, { once: true });
        }

        if (modalKey === 'numeracao-form') {
          openModal('modal-numeracao');
        }
      });
    });

    document.querySelectorAll('[data-close-modal]').forEach((button) => {
      button.addEventListener('click', () => {
        const modalId = button.dataset.closeModal;
        closeModal(modalId);
      });
    });

    document.getElementById('search-medicos')?.addEventListener('input', (event) => {
      ui.renderMedicosTable(appState, { q: event.target.value });
    });

    document.getElementById('search-estabelecimentos')?.addEventListener('input', (event) => {
      ui.renderEstabelecimentosTable(appState, { q: event.target.value });
    });

    document.getElementById('search-procedimentos')?.addEventListener('input', (event) => {
      ui.renderCatalogo(appState, { q: event.target.value });
    });

    document.getElementById('search-exames')?.addEventListener('input', (event) => {
      ui.renderExamesTable(appState, { q: event.target.value });
    });

    document.getElementById('search-numeracoes')?.addEventListener('input', (event) => {
      ui.renderNumeracoesTable(appState, { q: event.target.value });
    });

    document.getElementById('btn-limpar-estoque')?.addEventListener('click', () => {
      const total = appState.numeracoes_apac?.lista?.length || 0;
      if (!total) {
        ui.showToast('warning', 'O estoque de numerações já está vazio.');
        return;
      }
      const confirmed = window.confirm(`Deseja limpar todo o estoque de ${total} numeração(ões)?`);
      if (confirmed) {
        appState.numeracoes_apac.lista = [];
        persistAndRender();
        ui.showToast('success', 'Estoque de numerações limpo com sucesso.');
      }
    });

    const fillRemessaConfig = () => {
      const competencia = document.getElementById('remessa-competencia')?.value || new Date().toISOString().slice(0, 7).replace('-', '');
      const versao = document.getElementById('remessa-versao')?.value || '03.18';
      const orgaoOrigem = document.getElementById('remessa-orgao')?.value || 'SECRETARIA MUNICIPAL DE SAUDE';
      const sigla = document.getElementById('remessa-sigla')?.value || 'SECRET';
      const cnpj = document.getElementById('remessa-cnpj')?.value || '47970769000104';
      const medicoAuditor = document.getElementById('remessa-medico-auditor')?.value || '';
      const auditor = appState.medicos.find((item) => item.id === medicoAuditor) || appState.medicos[0] || {};
      appState.remessaConfig = {
        competencia: String(competencia).replace(/\D/g, '').slice(0, 6),
        versao,
        orgaoOrigem,
        sigla,
        cnpj: String(cnpj).replace(/\D/g, '').slice(0, 14) || '47970769000104',
        medicoAuditor: auditor.id || '',
        medicoAuditorNome: auditor.nome_completo || '',
        medicoAuditorCns: auditor.cartao_sus || '704008869689864'
      };
    };

    document.getElementById('remessa-competencia')?.addEventListener('input', fillRemessaConfig);
    document.getElementById('remessa-versao')?.addEventListener('input', fillRemessaConfig);
    document.getElementById('remessa-orgao')?.addEventListener('input', fillRemessaConfig);
    document.getElementById('remessa-sigla')?.addEventListener('input', fillRemessaConfig);
    document.getElementById('remessa-cnpj')?.addEventListener('input', fillRemessaConfig);
    document.getElementById('remessa-medico-auditor')?.addEventListener('change', fillRemessaConfig);
    document.getElementById('btn-gerar-remessa-datasus')?.addEventListener('click', () => {
      fillRemessaConfig();
      gerarRemessaDatasus();
    });
    document.getElementById('btn-avancar-datasus')?.addEventListener('click', () => {
      const selecionados = (appState.remessaRows || []).filter((row) => row.selected);
      if (!selecionados.length) {
        ui.showToast('error', 'Selecione pelo menos uma APAC antes de avançar para a remessa.');
        return;
      }
      const tabs = document.querySelectorAll('.tab-button');
      const target = document.querySelector('.tab-button[data-tab="remessa-final"]');
      tabs.forEach((btn) => btn.classList.toggle('active', btn === target));
      document.querySelectorAll('.tab-panel').forEach((panel) => {
        panel.classList.toggle('active', panel.id === 'tab-remessa-final');
      });
    });
    document.getElementById('btn-limpar-grade')?.addEventListener('click', () => {
      const confirmado = window.confirm('Deseja limpar todos os pacientes da grade atual? Certifique-se de que a remessa já foi validada.');
      if (!confirmado) return;

      appState.remessaRows = [];
      persistAndRender();
      ui.showToast('success', 'Grade de pacientes limpa com sucesso.');
    });
    document.getElementById('btn-remover-selecionados')?.addEventListener('click', () => {
      const idsVisiveis = new Set(linhasVisiveis().map((row) => row.id));
      const selecionados = (appState.remessaRows || []).filter((row) => idsVisiveis.has(row.id) && row.selected).length;
      if (!selecionados) {
        ui.showToast('warning', 'Nenhum paciente selecionado para exclusão.');
        return;
      }

      appState.remessaRows = (appState.remessaRows || []).filter((row) => !(idsVisiveis.has(row.id) && row.selected));
      persistAndRender();
      ui.showToast('success', `${selecionados} paciente(s) selecionado(s) removido(s) da grade.`);
    });

    document.addEventListener('click', (event) => {
      const devolverButton = event.target.closest('[data-devolver-remessa]');
      if (!devolverButton) return;
      const id = devolverButton.dataset.id;
      const historico = (appState.historico_remessas || []).find((item) => item.id === id);
      if (!historico) return;
      const numeracoes = Array.isArray(historico.numeracoes) ? historico.numeracoes : [];
      appState.numeracoes_apac.lista = [...new Set([...(numeracoes || []), ...(appState.numeracoes_apac.lista || [])])];
      appState.historico_remessas = (appState.historico_remessas || []).filter((item) => item.id !== id);
      persistAndRender();
      ui.showToast('success', `Numerações devolvidas ao estoque (${numeracoes.length}).`);
    });

    document.getElementById('btn-export-backup')?.addEventListener('click', () => {
      try {
        storage.exportJson();
        ui.showToast('success', 'Catálogo JSON exportado com sucesso.');
      } catch (error) {
        ui.showToast('error', 'Erro ao exportar backup.');
      }
    });

    document.getElementById('import-backup-input')?.addEventListener('change', async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      try {
        const imported = await storage.importJson(file);
        Object.assign(appState, imported);
        persistAndRender();
        ui.showToast('success', 'Catálogo importado com sucesso.');
      } catch (error) {
        ui.showToast('error', 'Arquivo JSON inválido ou incompatível.');
      } finally {
        event.target.value = '';
      }
    });

    document.getElementById('numeracao-form')?.addEventListener('submit', (event) => {
      event.preventDefault();
      const textarea = document.getElementById('numeracao-lote-input');
      const values = (textarea?.value || '')
        .split(/\r?\n|[,;\s]+/)
        .map((item) => item.trim())
        .filter((item) => item && /^\d{12}-\d$/.test(item));

      if (!values.length) {
        ui.showToast('error', 'Nenhuma numeração válida foi informada.');
        return;
      }

      appState.numeracoes_apac.lista = [...new Set([...(appState.numeracoes_apac.lista || []), ...values])];
      persistAndRender();
      closeModal('modal-numeracao');
      ui.showToast('success', `${values.length} numeração(ões) adicionada(s) com sucesso.`);
    });

    document.addEventListener('click', (event) => {
      const flipButton = event.target.closest('[data-flip-card]');
      const editButton = event.target.closest('[data-edit]');
      const deleteButton = event.target.closest('[data-delete]');
      const remessaEditButton = event.target.closest('[data-remessa-edit]');

      if (flipButton) {
        const card = flipButton.closest('.oci-card-container')?.querySelector('.oci-card-inner');
        if (card) card.classList.toggle('is-flipped');
        return;
      }

      if (editButton) {
        const type = editButton.dataset.edit;
        const id = editButton.dataset.id;
        routeAction(type, id);
      }

      if (deleteButton) {
        const type = deleteButton.dataset.delete;
        const id = deleteButton.dataset.id;
        handleDelete(type, id);
      }

      if (remessaEditButton) {
        const rowId = remessaEditButton.dataset.rowId;
        const row = (appState.remessaRows || []).find((entry) => entry.id === rowId);
        if (!row) return;
        remessaFormState.rowId = rowId;
        remessaFormState.draft = null;
        openModal('modal-remessa', { title: 'Conferência da remessa' });
        const title = document.getElementById('remessa-modal-title');
        if (title) title.textContent = 'Conferência da remessa';
        ui.fillRemessaForm(row, appState);
      }
    });

    // Correção: Fluxo de salvamento do modal agora atualizado e não fecha silenciosamente
    document.getElementById('remessa-form')?.addEventListener('submit', (event) => {
      event.preventDefault();
      try {
        const form = event.currentTarget;
        if (!remessaFormState.rowId) {
          ui.showToast('error', 'Não foi possível identificar a linha em conferência.');
          return;
        }
        if (!form.reportValidity()) {
          ui.showToast('error', 'Revise os campos obrigatórios da conferência.');
          return;
        }
        
        const formData = new FormData(form);
        const payload = Object.fromEntries(formData.entries());
        payload.procedimentos = ui.getProcedimentosCarrinho();
        payload.unidade_exame = document.getElementById('conf-uni-exame')?.value || '';
        payload.cid_principal = document.getElementById('conf-cid')?.value || '';
        payload.cid = payload.cid_principal;
        payload.procedimentos_extras = payload.procedimentos.filter((item) => item.extra_sigtap);
        const racaCorPorCodigo = {
          '01': 'BRANCA',
          '02': 'PRETA',
          '03': 'PARDA',
          '04': 'AMARELA',
          '05': 'INDIGENA',
          '99': '99'
        };

        let rowFound = false;
        appState.remessaRows = (appState.remessaRows || []).map((row) => {
          if (row.id !== remessaFormState.rowId) return row;
          rowFound = true;
          const next = {
            ...row,
            ...payload,
            paciente: payload.nome || row.paciente || '',
            mae: payload.mae ?? row.mae ?? '',
            contato: payload.contato ?? row.contato ?? '',
            contato_1: payload.contato ?? row.contato_1 ?? '',
            raca_cor: racaCorPorCodigo[payload.raca] || payload.raca || row.raca_cor || '',
            rua: payload.endereco || row.rua || '',
            numero: payload.numero ?? row.numero ?? row.nro ?? '',
            nro: payload.numero ?? row.nro ?? row.numero ?? '',
            bairro: payload.bairro ?? row.bairro ?? '',
            data_exame: payload.data_exame || '',
            data_inicio: payload.data_inicial || '',
            data_fim: payload.data_final || '',
            unidade_exame: payload.unidade_exame
          };
          next.status = statusDaLinha(next);
          return next;
        });

        if (!rowFound && String(remessaFormState.rowId).startsWith('manual_') && remessaFormState.draft) {
          const linha = {
            ...remessaFormState.draft,
            ...payload,
            paciente: payload.nome || '',
            mae: payload.mae || '',
            contato: payload.contato || '',
            contato_1: payload.contato || '',
            raca_cor: racaCorPorCodigo[payload.raca] || payload.raca || '',
            rua: payload.endereco || '',
            numero: payload.numero || '',
            nro: payload.numero || '',
            bairro: payload.bairro || '',
            data_exame: payload.data_exame || '',
            data_inicio: payload.data_inicial || '',
            data_fim: payload.data_final || '',
            unidade_exame: payload.unidade_exame,
            status: 'warning'
          };
          linha.status = statusDaLinha(linha);
          appState.remessaRows.unshift(linha);
          rowFound = true;
        }

        if (!rowFound) {
          ui.showToast('error', 'A linha da conferência não está mais disponível.');
          return;
        }

        persistAndRender();
        closeModal('modal-remessa');
        ui.showToast('success', 'Conferência da remessa atualizada com sucesso.');
      } catch (error) {
        console.error("Erro ao salvar:", error);
        ui.showToast('error', 'Erro interno ao salvar. Verifique os dados.');
      }
    });
  }

  async function carregarDicionariosEstaticos() {
    try {
      const resCeps = await fetch('data/ceps_microregiao.json');
      if (!resCeps.ok) throw new Error(`Mapa de CEPs indisponível: ${resCeps.status}`);
      const ceps = await resCeps.json();
      if (!ceps || typeof ceps !== 'object' || Array.isArray(ceps)) {
        throw new Error('Formato inválido para o mapa de CEPs.');
      }
      window.GestorOCI_CEPs = ceps;
    } catch (error) {
      console.error(error);
      ui.showToast('warning', 'Mapa de CEPs indisponível; a validação regional não será aplicada.');
    }

    try {
      const resSigtap = await fetch('data/sigtap.json');
      if (!resSigtap.ok) throw new Error(`Dicionário SIGTAP indisponível: ${resSigtap.status}`);
      const sigtap = await resSigtap.json();
      if (!sigtap || typeof sigtap !== 'object' || Array.isArray(sigtap)) {
        throw new Error('Formato inválido para o dicionário SIGTAP.');
      }
      window.GestorOCI_Sigtap = sigtap;
    } catch (error) {
      console.error(error);
      ui.showToast('warning', 'Dicionário SIGTAP indisponível.');
    }

    console.log('Dicionários locais carregados:', Object.keys(window.GestorOCI_CEPs).length, 'CEPs');
  }

  // Inicialização assíncrona para mesclar dados locais e remotos
  async function init() {
    bindTabs();
    bindGlobalEvents();
    await carregarDicionariosEstaticos();
    if (window.GestorOCIFirebaseAdapter && window.GestorOCIFirebaseAdapter.init()) {
      ui.setStatusLabel('Sincronizando com a Nuvem...');
      const mergedState = await storage.loadFromBackend(window.GestorOCI.defaultState || {});
      Object.assign(appState, mergedState);
      ui.setStatusLabel('Armazenamento Híbrido Ativo');
    } else {
      ui.setStatusLabel('Armazenamento Local Ativo');
    }
    persistAndRender();
  }

  init();
})();