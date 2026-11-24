(function (global) {
  const STORAGE_KEY = 'gestor_oci_state_v1';

  const api = {
    mergeDefaultOcis(defaultState, state) {
      const base = this.normalizeState(state);
      const atuais = Array.isArray(base.procedimentos_oci) ? base.procedimentos_oci : [];
      const defaults = Array.isArray(defaultState?.procedimentos_oci) ? defaultState.procedimentos_oci : [];
      const codigos = new Set(atuais.map((item) => String(item?.cod_principal || item?.codigo_oci || '').trim()).filter(Boolean));
      const faltantes = defaults.filter((item) => {
        const codigo = String(item?.cod_principal || item?.codigo_oci || '').trim();
        return codigo && !codigos.has(codigo);
      });
      base.procedimentos_oci = faltantes.length ? [...atuais, ...faltantes] : atuais;
      return base;
    },
    readLocalStorage() {
      try { return JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (e) { return null; }
    },
    writeLocalStorage(state) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; } catch (e) { return false; }
    },
    hydrateState(defaultState) {
      const saved = this.readLocalStorage();
      const state = this.normalizeState(saved ? { ...defaultState, ...saved } : defaultState);
      return this.mergeDefaultOcis(defaultState, state);
    },
    normalizeState(state) {
      const base = {
        medicos: [], estabelecimentos: [], procedimentos_oci: [], exames_ortopedia: [],
        numeracoes_apac: { lista: [] }, historico_remessas: [],
        remessaConfig: { competencia: new Date().toISOString().slice(0, 7).replace('-', ''), versao: '03.18', orgaoOrigem: 'SECRETARIA MUNICIPAL DE SAUDE', sigla: 'SECRET', cnpj: '47970769000104', medicoAuditor: '' }
      };
      return {
        ...base, ...state,
        remessaRows: Array.isArray(state?.remessaRows) ? state.remessaRows : [],
        historico_remessas: Array.isArray(state?.historico_remessas) ? state.historico_remessas : [],
        numeracoes_apac: { lista: Array.isArray(state?.numeracoes_apac?.lista) ? state.numeracoes_apac.lista : [] }
      };
    },
    loadState(defaultState) {
      const state = this.hydrateState(defaultState || {});
      this.writeLocalStorage(state);
      return state;
    },
    saveState(state) {
      const normalized = this.normalizeState(state);
      this.writeLocalStorage(normalized);
      return normalized;
    },
    exportJson() {
      const state = this.readLocalStorage() || this.normalizeState(global.DEFAULT_APP_STATE || {});
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `gestor_oci_catalogo_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
      return true;
    },
    async importJson(file) {
      if (!file) throw new Error('Arquivo não informado.');
      const parsed = JSON.parse(await file.text());
      const normalized = this.normalizeState(parsed);
      this.writeLocalStorage(normalized);
      return normalized;
    },
    async saveToBackend(state) {
      this.saveState(state); // Salva localmente primeiro
      if (global.GestorOCIFirebaseAdapter) {
        await global.GestorOCIFirebaseAdapter.save(state); // Envia catálogos para a nuvem
      }
      return state;
    },
    async loadFromBackend(defaultState) {
      const localState = this.loadState(defaultState);
      if (global.GestorOCIFirebaseAdapter) {
        const cloudState = await global.GestorOCIFirebaseAdapter.load();
        if (cloudState) {
          // Mescla catálogos da nuvem com dados locais sensíveis
          const locaisOcis = Array.isArray(localState.procedimentos_oci) ? localState.procedimentos_oci : [];
          const nuvemOcis = Array.isArray(cloudState.procedimentos_oci) ? cloudState.procedimentos_oci : [];
          const codigosOcis = new Set();
          const procedimentosOci = [...nuvemOcis, ...locaisOcis].filter((item) => {
            const codigo = String(item?.cod_principal || item?.codigo_oci || '').trim();
            if (codigo && codigosOcis.has(codigo)) return false;
            if (codigo) codigosOcis.add(codigo);
            return true;
          });
          Object.assign(localState, {
            medicos: cloudState.medicos || localState.medicos,
            estabelecimentos: cloudState.estabelecimentos || localState.estabelecimentos,
            procedimentos_oci: procedimentosOci,
            exames_ortopedia: cloudState.exames_ortopedia || localState.exames_ortopedia
          });
          Object.assign(localState, { procedimentos_oci: this.mergeDefaultOcis(defaultState, localState).procedimentos_oci });
          this.saveState(localState);
        }
      }
      return localState;
    }
  };

  global.GestorOCI = global.GestorOCI || {};
  global.GestorOCI.storage = api;
})(window);