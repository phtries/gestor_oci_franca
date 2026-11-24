(function (global) {
  const medicos = [];
  const estabelecimentos = [];
  const numeracoesApac = { lista: [] };

  const procedimentosOci = [
    {
      id: 'proc-1',
      tipo_oci: 'RISCO_CIRURGICO',
      cod_principal: '0902010018',
      nome_oci: 'OCI AVALIACAO DE RISCO CIRURGICO',
      procedimentos_secundarios: [
        { cod_procedimento: '0301010072', nome_procedimento: 'CONSULTA MEDICA EM ATENCAO ESPECIALIZADA', qtd_padrao: 2, exige_terceiro: false },
        { cod_procedimento: '0211020036', nome_procedimento: 'ELETROCARDIOGRAMA', qtd_padrao: 1, exige_terceiro: true },
      ]
    },
    {
      id: 'proc-2',
      tipo_oci: 'CARDIOLOGIA',
      cod_principal: '0902010026',
      nome_oci: 'OCI AVALIACAO CARDIOLOGICA',
      procedimentos_secundarios: [
        { cod_procedimento: '0301010072', nome_procedimento: 'CONSULTA MEDICA EM ATENCAO ESPECIALIZADA', qtd_padrao: 2, exige_terceiro: false },
        { cod_procedimento: '0211020036', nome_procedimento: 'ELETROCARDIOGRAMA', qtd_padrao: 1, exige_terceiro: true }
      ]
    },
    {
      id: 'proc-3',
      tipo_oci: 'ORTOPEDIA',
      cod_principal: '0903010011',
      nome_oci: 'OCI AVALIACAO DIAGNOSTICA EM ORTOPEDIA COM RECURSOS DE RADIOLOGIA',
      procedimentos_secundarios: [
        { cod_procedimento: '0301010072', nome_procedimento: 'CONSULTA MEDICA EM ATENCAO ESPECIALIZADA', qtd_padrao: 2, exige_terceiro: false },
        { cod_procedimento: 'DINAMICO_RX', nome_procedimento: 'RADIOGRAFIA', qtd_padrao: 1, exige_terceiro: true }
      ]
    },
    {
      id: 'proc-4',
      tipo_oci: 'ORTOPEDIA_USG',
      cod_principal: '0903010020',
      nome_oci: 'OCI AVALIACAO DIAGNOSTICA EM ORTOPEDIA COM RECURSOS DE RADIOLOGIA E ULTRASSONOGRAFIA',
      idade_minima: 0,
      idade_maxima: 130,
      cids_permitidos: 'I234, I511, M122, M236, M65, M650, M651, M652, M654, M658, M659, M66, M662, M663, M664, M665, M673, M680, M700, M87, M871, M872, M873, M878, M879, M903, M904, M905, S532, S533, S633, S932',
      procedimentos_secundarios: [
        { cod_procedimento: '0301010072', nome_procedimento: 'CONSULTA MEDICA EM ATENCAO ESPECIALIZADA', qtd_padrao: 2, exige_terceiro: false },
        { cod_procedimento: '0205020062', nome_procedimento: 'ULTRASSONOGRAFIA DE ARTICULACAO', qtd_padrao: 1, exige_terceiro: true }
      ]
    }
  ];

  const examesOrtopedia = [
    { id: 'rx-1', cod: '0204040035', nome: 'RADIOGRAFIA DE ARTICULACAO ESCAPULO-UMERAL' },
    { id: 'rx-2', cod: '0204040116', nome: 'RADIOGRAFIA DE ESCAPULA/OMBRO (TRES POSICOES)' },
    { id: 'rx-3', cod: '0204040078', nome: 'RADIOGRAFIA DE COTOVELO' },
    { id: 'rx-4', cod: '0204040124', nome: 'RADIOGRAFIA DE PUNHO (AP+LATERAL+OBLIQUA)' },
    { id: 'rx-5', cod: '0204040094', nome: 'RADIOGRAFIA DE MAO' },
    { id: 'rx-6', cod: '0204060141', nome: 'RADIOGRAFIA DE JOELHO OU PATELA (AP+LATERAL+OBLIQUA+3 AXIAIS)' },
    { id: 'rx-7', cod: '0204060133', nome: 'RADIOGRAFIA DE JOELHO OU PATELA (AP+LATERAL+AXIAL)' },
    { id: 'rx-8', cod: '0204060095', nome: 'RADIOGRAFIA DE BACIA' },
    { id: 'rx-9', cod: '0204060150', nome: 'RADIOGRAFIA DE PE / DEDOS DO PE' },
    { id: 'rx-10', cod: '0204020034', nome: 'RADIOGRAFIA DE COLUNA CERVICAL (AP+LATERAL+TO+OBLIQUAS)' },
    { id: 'rx-11', cod: '0204020077', nome: 'RADIOGRAFIA DE COLUNA LOMBO-SACRA (C/OBLIQUAS)' },
    { id: 'rx-12', cod: '0204020093', nome: 'RADIOGRAFIA DE COLUNA TORACICA (AP+LATERAL)' },
    { id: 'rx-13', cod: '0204020107', nome: 'RADIOGRAFIA DE COLUNA TORACO-LOMBAR' },
    { id: 'rx-14', cod: '0204060060', nome: 'RADIOGRAFIA DE ARTICULACAO COXO-FEMORAL' },
    { id: 'rx-15', cod: '0204060176', nome: 'RADIOGRAFIA PANORAMICA DE MEMBROS INFERIORES' },
    { id: 'rx-16', cod: '0204060125', nome: 'RADIOGRAFIA DE JOELHO (AP+LATERAL)' },
    { id: 'rx-17', cod: '0204060109', nome: 'RADIOGRAFIA DE CALCANEO' },
    { id: 'rx-18', cod: '0204020131', nome: 'RADIOGRAFIA PANORAMICA DE COLUNA TOTAL-TELESPONDILOGRAFIA (P/ESCOLIOSE)' },
    { id: 'rx-19', cod: '0204020085', nome: 'RADIOGRAFIA DE COLUNA LOMBO-SACRA FUNCIONAL/DINAMICA' },
    { id: 'rx-20', cod: '0204020042', nome: 'RADIOGRAFIA DE COLUNA CERVICAL (AP+LATERAL+TO/FLEXAO)' }
  ];

  global.DEFAULT_APP_STATE = {
    medicos,
    estabelecimentos,
    procedimentos_oci: procedimentosOci,
    exames_ortopedia: examesOrtopedia,
    numeracoes_apac: numeracoesApac,
    firebaseConfig: { apiKey: '', projectId: '' }
  };

  global.GestorOCI = global.GestorOCI || {};
  global.GestorOCI.defaultState = global.DEFAULT_APP_STATE;
})(window);
