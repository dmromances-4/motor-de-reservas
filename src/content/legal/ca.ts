import type { LegalChrome, LegalDoc } from "./types";

/**
 * Textos legales en català. Variables: {{holder}}, {{nif}}, {{address}},
 * {{registry}}, {{jurisdiction}}, {{hosting}}, {{email}}, {{version}},
 * {{venue}} i {{venueDetails}} (privacitat d'un restaurant concret).
 */

export const chrome: LegalChrome = {
  draftTitle: "Esborrany pendent de revisió",
  draftBody:
    "Aquest text és un esborrany. Les dades marcades com a [PENDENT] es completaran abans de la versió definitiva.",
  updated: "Última actualització",
  version: "Versió",
  back: "Tornar a l'inici",
  otherDocs: "Altres textos legals",
  pending: {
    holder: "[PENDENT: titular (nom o raó social)]",
    nif: "[PENDENT: NIF]",
    address: "[PENDENT: domicili]",
    registry: "[PENDENT: dades registrals]",
    jurisdiction: "[PENDENT: ciutat dels jutjats]",
    hosting: "[PENDENT: proveïdor d'allotjament i país]",
  },
};

export const legalNotice: LegalDoc = {
  title: "Avís legal",
  description: "Identificació del titular de Taula Plena i condicions d'ús del lloc web.",
  sections: [
    {
      h: "1. Titular del lloc web",
      blocks: [
        "En compliment de l'article 10 de la Llei 34/2002, de serveis de la societat de la informació i de comerç electrònic (LSSI), s'informa que aquest lloc web i el servei Taula Plena són titularitat de:",
        {
          list: [
            "Titular: {{holder}}",
            "NIF: {{nif}}",
            "Domicili: {{address}}",
            "Dades registrals: {{registry}}",
            "Email de contacte: {{email}}",
          ],
        },
      ],
    },
    {
      h: "2. Objecte",
      blocks: [
        "Taula Plena és un programari de gestió de reserves per a restaurants (widget de reserves, panell de gestió, comunicacions amb els clients i eines relacionades). Aquest avís regula l'accés i l'ús del lloc web públic. La contractació del servei per part dels restaurants es regeix per les Condicions del servei.",
      ],
    },
    {
      h: "3. Condicions d'ús",
      blocks: [
        "L'accés al lloc web és gratuït i implica l'acceptació d'aquest avís. La persona usuària es compromet a fer-ne un ús lícit, a no introduir-hi programes maliciosos, a no intentar accedir a àrees restringides sense autorització i a no utilitzar-lo per enviar comunicacions no sol·licitades.",
      ],
    },
    {
      h: "4. Propietat intel·lectual i industrial",
      blocks: [
        "Els textos, el disseny, el codi, la marca «Taula Plena» i la resta d'elements del lloc web pertanyen al titular o a tercers que n'han autoritzat l'ús. No es poden reproduir, distribuir ni transformar sense autorització, excepte per a l'ús personal i privat. Els noms i les marques dels restaurants que utilitzen el servei pertanyen als seus titulars.",
      ],
    },
    {
      h: "5. Responsabilitat",
      blocks: [
        "El titular treballa perquè la informació sigui exacta i el lloc estigui disponible, però no pot garantir l'absència d'errors o interrupcions. La informació de cada restaurant (horaris, cartes, preus, disponibilitat) la publica el mateix restaurant, que n'és el responsable. El titular no respon dels continguts de llocs de tercers enllaçats des d'aquest web.",
      ],
    },
    {
      h: "6. Protecció de dades i galetes",
      blocks: [
        "El tractament de dades personals es descriu a la Política de privacitat. Aquest lloc només fa servir galetes tècniques necessàries (sessió i seguretat), que no requereixen consentiment; no fem servir galetes publicitàries ni d'analítica de tercers.",
      ],
    },
    {
      h: "7. Llei aplicable",
      blocks: [
        "Aquest avís es regeix per la legislació espanyola. Per a qualsevol controvèrsia, les parts se sotmeten als jutjats i tribunals que corresponguin d'acord amb la llei; si la persona usuària és consumidora, els del seu domicili.",
      ],
    },
  ],
};

export const terms: LegalDoc = {
  title: "Condicions del servei",
  description: "Condicions generals de contractació de Taula Plena per a restaurants.",
  sections: [
    {
      h: "1. Parts i objecte",
      blocks: [
        "Aquestes condicions regulen la relació entre {{holder}} (NIF {{nif}}, domicili a {{address}}), titular de Taula Plena («Taula Plena»), i el professional o l'empresa que crea un compte per gestionar un o més establiments («el Restaurant»).",
        "Taula Plena ofereix, en modalitat de programari com a servei, un sistema de reserves que inclou: widget de reserves per a la web del Restaurant, panell de gestió (reserves, mapa de sala, clients, equip), comunicacions automàtiques amb els clients, campanyes, analítica i, si el Restaurant ho activa, cobrament de dipòsits o garantia amb targeta a través de Stripe.",
        "El servei s'adreça exclusivament a professionals. Qui accepta aquestes condicions declara que té capacitat per obligar el Restaurant.",
      ],
    },
    {
      h: "2. Alta i compte",
      blocks: [
        "Per fer servir el servei cal crear un compte amb dades veraces i mantenir-les actualitzades. El Restaurant és responsable de custodiar les credencials, de les accions dels usuaris que convidi al seu equip i de revocar l'accés de qui ja no hi treballi.",
        "En crear el compte, el Restaurant accepta aquestes condicions i el Contracte d'encàrrec del tractament, que en forma part com a annex.",
      ],
    },
    {
      h: "3. Prova gratuïta i preu",
      blocks: [
        "El servei es pot provar gratuïtament, sense targeta, durant el període que s'indiqui en el moment de l'alta. Taula Plena no cobra comissions per reserva.",
        "Abans que acabi la prova, Taula Plena informarà el Restaurant del preu i de les condicions del pla corresponent. No es farà cap càrrec sense que el Restaurant ho accepti expressament. Els preus no inclouen l'IVA ni el cost dels missatges SMS o WhatsApp de les campanyes, si n'hi ha, que s'informaran per separat.",
      ],
    },
    {
      h: "4. Obligacions del Restaurant",
      blocks: [
        {
          list: [
            "Fer un ús lícit del servei i no utilitzar-lo per enviar comunicacions comercials sense el consentiment dels destinataris.",
            "Publicar informació veraç sobre l'establiment, la disponibilitat i les condicions de reserva (incloses les de dipòsits, garanties i cancel·lació) i complir-les davant dels seus clients.",
            "Complir la normativa de protecció de dades com a responsable del tractament de les dades dels seus clients, en particular el deure d'informar i, quan escaigui, obtenir el consentiment.",
            "No intentar accedir a dades d'altres restaurants, ni interferir en el funcionament del servei.",
          ],
        },
      ],
    },
    {
      h: "5. Pagaments dels clients del Restaurant",
      blocks: [
        "Els dipòsits i les garanties amb targeta es processen a través de Stripe. Taula Plena no emmagatzema dades de targetes. El Restaurant és qui fixa i aplica aquestes condicions als seus clients i qui respon de les devolucions i reclamacions que se'n derivin.",
      ],
    },
    {
      h: "6. Disponibilitat i suport",
      blocks: [
        "Taula Plena posa els mitjans raonables perquè el servei estigui disponible i funcioni correctament, fa còpies de seguretat i aplica mesures de seguretat adequades. Poden produir-se interrupcions per manteniment, que s'intentaran fer fora dels horaris de servei, o per causes alienes. El suport s'ofereix per email a {{email}}.",
        "Taula Plena pot millorar i modificar les funcionalitats del servei. Si una modificació elimina una funcionalitat essencial, ho comunicarà amb antelació raonable.",
      ],
    },
    {
      h: "7. Dades i protecció de dades",
      blocks: [
        "Les dades dels clients del Restaurant són del Restaurant, que n'és el responsable del tractament. Taula Plena hi actua com a encarregat del tractament segons el Contracte d'encàrrec del tractament.",
        "El Restaurant pot exportar en qualsevol moment els seus clients i reserves. Les dades dels usuaris del compte (nom, email, accessos) les tracta Taula Plena com a responsable, segons la Política de privacitat.",
      ],
    },
    {
      h: "8. Propietat intel·lectual",
      blocks: [
        "Taula Plena conserva tots els drets sobre el programari, la marca i la documentació. El Restaurant obté un dret d'ús no exclusiu i intransferible mentre el contracte estigui vigent. El Restaurant conserva els drets sobre els seus continguts (logotip, fotografies, textos) i autoritza Taula Plena a utilitzar-los només per prestar el servei.",
      ],
    },
    {
      h: "9. Responsabilitat",
      blocks: [
        "Taula Plena respon dels danys causats per incompliment doloso o negligent de les seves obligacions. Excepte en cas de dol o culpa greu, la responsabilitat total de Taula Plena es limita a l'import pagat pel Restaurant en els dotze mesos anteriors al fet que l'origina, i no inclou el lucre cessant ni els danys indirectes. Durant la prova gratuïta, el servei es presta tal com és.",
      ],
    },
    {
      h: "10. Durada, baixa i fi del servei",
      blocks: [
        "El contracte és indefinit i sense permanència. El Restaurant pot donar-se de baixa en qualsevol moment escrivint a {{email}} o des del panell quan estigui disponible. Taula Plena pot resoldre el contracte amb un preavís de trenta dies, o immediatament en cas d'incompliment greu (per exemple, enviament de correu brossa o impagament).",
        "En acabar el contracte, el Restaurant disposa de trenta dies per exportar les seves dades. Passat aquest termini, Taula Plena les suprimirà o, si el Restaurant ho demana, les hi retornarà, excepte les que calgui conservar per obligació legal.",
      ],
    },
    {
      h: "11. Modificacions",
      blocks: [
        "Taula Plena pot modificar aquestes condicions. Els canvis rellevants es notificaran per email amb trenta dies d'antelació; si el Restaurant no hi està d'acord, pot donar-se de baixa abans que entrin en vigor.",
      ],
    },
    {
      h: "12. Llei aplicable i jurisdicció",
      blocks: [
        "Aquestes condicions es regeixen per la legislació espanyola. Per a qualsevol controvèrsia, les parts se sotmeten als jutjats i tribunals de {{jurisdiction}}.",
      ],
    },
  ],
};

export const dpa: LegalDoc = {
  title: "Contracte d'encàrrec del tractament",
  description:
    "Contracte entre el restaurant (responsable) i Taula Plena (encarregat) segons l'article 28 del RGPD.",
  sections: [
    {
      h: "1. Parts",
      blocks: [
        "D'una banda, el Restaurant que accepta aquest contracte en crear el compte a Taula Plena, com a responsable del tractament («el Responsable»). De l'altra, {{holder}}, amb NIF {{nif}} i domicili a {{address}}, titular de Taula Plena, com a encarregat del tractament («l'Encarregat»).",
        "Aquest contracte forma part de les Condicions del servei i compleix l'article 28 del Reglament (UE) 2016/679 (RGPD) i la Llei orgànica 3/2018 (LOPDGDD).",
      ],
    },
    {
      h: "2. Objecte, durada, naturalesa i finalitat",
      blocks: [
        "L'Encarregat tractarà les dades personals necessàries per prestar al Responsable el servei de gestió de reserves descrit a les Condicions del servei: rebre i gestionar reserves, enviar les comunicacions de servei (confirmacions, recordatoris, reconfirmacions), gestionar la sala i la fitxa dels clients, cobrar dipòsits o garanties, enviar les campanyes que el Responsable decideixi i elaborar estadístiques per al Responsable.",
        "Els tractaments consisteixen en: recollida, registre, organització, conservació, consulta, modificació, comunicació per transmissió als subencarregats indicats, supressió i destrucció.",
        "El contracte dura mentre el Responsable utilitzi el servei. En acabar, s'aplica l'apartat 8.",
      ],
    },
    {
      h: "3. Dades i persones interessades",
      blocks: [
        {
          list: [
            "Clients i persones que reserven: nom i cognoms, email, telèfon, idioma, data i hora de la reserva, nombre de persones, ocasió, notes, historial de visites, etiquetes, preferències i consentiments de comunicacions comercials.",
            "Al·lèrgies i intoleràncies alimentàries, que el client facilita voluntàriament i que poden constituir dades de salut (article 9 del RGPD). Només es tracten per preparar la visita amb seguretat.",
            "Dades de pagament: només la referència de l'operació; les dades de targeta les tracta directament Stripe.",
            "Personal del Responsable: nom, email, rol i registre d'accessos.",
          ],
        },
      ],
    },
    {
      h: "4. Obligacions de l'Encarregat",
      blocks: [
        {
          list: [
            "Tractar les dades només per prestar el servei i seguint les instruccions documentades del Responsable, que són aquest contracte i la configuració que fa al panell. Si considera que una instrucció infringeix la normativa, l'informarà immediatament.",
            "No utilitzar les dades per a finalitats pròpies ni comunicar-les a tercers, excepte als subencarregats autoritzats o per obligació legal.",
            "Garantir que les persones autoritzades a tractar les dades s'han compromès a mantenir-ne la confidencialitat.",
            "Aplicar les mesures de seguretat de l'article 32 del RGPD: xifratge en trànsit (HTTPS), contrasenyes xifrades, control d'accés per rols, separació de les dades de cada restaurant, còpies de seguretat i registre d'esdeveniments de seguretat.",
            "Ajudar el Responsable a atendre els drets d'accés, rectificació, supressió, oposició, limitació i portabilitat, amb eines al panell (fitxa, exportació i supressió de clients). Si un interessat s'adreça a l'Encarregat, li traslladarà la petició sense dilació.",
            "Notificar al Responsable, sense dilació indeguda i en tot cas en un termini màxim de 48 hores, les violacions de seguretat de les dades de les quals tingui coneixement, amb la informació disponible per documentar-les i comunicar-les.",
            "Ajudar el Responsable, quan escaigui, en les avaluacions d'impacte i les consultes prèvies.",
            "Posar a disposició del Responsable la informació necessària per demostrar el compliment d'aquest contracte i permetre auditories raonables, amb preavís i a càrrec del Responsable.",
            "Portar el registre d'activitats de tractament que fa per compte del Responsable.",
          ],
        },
      ],
    },
    {
      h: "5. Obligacions del Responsable",
      blocks: [
        {
          list: [
            "Disposar d'una base jurídica per al tractament i informar els seus clients (el widget enllaça una política de privacitat que l'identifica com a responsable).",
            "Obtenir el consentiment per a les comunicacions comercials (el widget i les importacions el registren) i respectar les baixes.",
            "Introduir només les dades necessàries i vetllar perquè el seu equip faci un ús correcte del servei.",
          ],
        },
      ],
    },
    {
      h: "6. Subencarregats",
      blocks: [
        "El Responsable autoritza de manera general l'Encarregat a recórrer als subencarregats següents, necessaris per prestar el servei:",
        {
          list: [
            "Allotjament dels servidors i de les còpies de seguretat: {{hosting}}.",
            "Enviament d'emails: Resend (Resend, Inc.), amb enviament des de la regió de la Unió Europea.",
            "Pagaments amb targeta, si el Responsable activa dipòsits o garanties: Stripe Payments Europe, Ltd.",
            "SMS i WhatsApp, si el Responsable fa campanyes per aquests canals: Twilio Ireland Ltd.",
            "Assistent de reserves amb intel·ligència artificial, només si el Responsable l'activa: el proveïdor de models indicat al panell.",
          ],
        },
        "L'Encarregat informarà el Responsable de qualsevol canvi de subencarregats amb almenys quinze dies d'antelació; el Responsable s'hi pot oposar i, si no hi ha alternativa, resoldre el contracte. L'Encarregat imposarà a cada subencarregat les mateixes obligacions de protecció de dades.",
      ],
    },
    {
      h: "7. Transferències internacionals",
      blocks: [
        "Si algun subencarregat tracta dades fora de l'Espai Econòmic Europeu, la transferència es farà amb garanties adequades: decisió d'adequació (com el Marc de privacitat de dades UE-EUA, si el proveïdor hi està adherit) o clàusules contractuals tipus de la Comissió Europea.",
      ],
    },
    {
      h: "8. Fi de la prestació",
      blocks: [
        "En acabar el servei, el Responsable pot exportar les dades durant trenta dies. Després, l'Encarregat les suprimirà, incloses les còpies, en un termini màxim de noranta dies (el temps de rotació de les còpies de seguretat), excepte les que hagi de conservar bloquejades per obligació legal mentre puguin derivar-se'n responsabilitats.",
      ],
    },
    {
      h: "9. Contacte",
      blocks: [
        "Per a qualsevol qüestió sobre aquest contracte o sobre protecció de dades: {{email}}. Versió del contracte: {{version}}.",
      ],
    },
  ],
};

export function privacy(venue: boolean): LegalDoc {
  if (venue) {
    return {
      title: "Política de privacitat",
      description: "Com tracta les teves dades el restaurant on reserves.",
      sections: [
        {
          h: "Responsable del tractament",
          blocks: [
            "El responsable de les teves dades és {{venue}}{{venueDetails}}. Taula Plena ({{holder}}) presta el servei de reserves i hi actua com a encarregat del tractament per compte del restaurant.",
          ],
        },
        {
          h: "Quines dades tractem i per a què",
          blocks: [
            {
              list: [
                "Gestionar la teva reserva: nom, email, telèfon, nombre de persones, data, al·lèrgies, ocasió i notes. Base legal: l'execució de la reserva que demanes.",
                "Avisos de la reserva: confirmació, recordatori, reconfirmació i canvis per email, SMS o WhatsApp. Base legal: l'execució de la reserva.",
                "Al·lèrgies i intoleràncies: només per preparar la teva visita amb seguretat. Les facilites voluntàriament i amb el teu consentiment explícit.",
                "Comunicacions comercials (novetats, ofertes, esdeveniments): només si marques la casella corresponent. Base legal: el teu consentiment, que pots retirar en qualsevol moment.",
                "Pagaments i garanties: si la reserva demana dipòsit o targeta en garantia, el pagament el processa Stripe; no guardem les dades de la teva targeta.",
              ],
            },
          ],
        },
        {
          h: "Conservació",
          blocks: [
            "Conservem les dades de la reserva mentre siguis client del restaurant i durant els terminis legals aplicables. Les dades de comunicacions comercials, fins que retiris el consentiment.",
          ],
        },
        {
          h: "Destinataris",
          blocks: [
            "No cedim les teves dades a tercers excepte per obligació legal. Fem servir proveïdors que tracten dades per compte del restaurant (allotjament, enviament d'emails i missatges, pagaments) amb les garanties que exigeix el RGPD.",
          ],
        },
        {
          h: "Els teus drets",
          blocks: [
            "Pots exercir els drets d'accés, rectificació, supressió, oposició, limitació i portabilitat, i retirar el consentiment, adreçant-te a {{venue}}. Cada email comercial inclou un enllaç per donar-te de baixa. També pots reclamar davant l'Autoritat Catalana de Protecció de Dades (apdcat.gencat.cat) o l'Agència Espanyola de Protecció de Dades (aepd.es).",
          ],
        },
      ],
    };
  }
  return {
    title: "Política de privacitat",
    description: "Com tracta Taula Plena les dades personals.",
    sections: [
      {
        h: "1. Qui som",
        blocks: [
          "Taula Plena és titularitat de {{holder}} (NIF {{nif}}, domicili a {{address}}). Per a qualsevol qüestió sobre privacitat, escriu a {{email}}.",
          "Aquesta política explica com tractem les dades com a responsables (visitants del web, persones que ens contacten i usuaris dels comptes dels restaurants) i com les tractem com a encarregats quan reserves en un restaurant que fa servir Taula Plena.",
        ],
      },
      {
        h: "2. Formulari de contacte",
        blocks: [
          "Tractem el nom, el restaurant, l'email, el telèfon (opcional) i el missatge per respondre't i, si ho demanes, preparar-te una proposta. Base legal: el teu consentiment en enviar el formulari i les mesures precontractuals que sol·licites. Conservem el missatge el temps necessari per atendre't i, com a màxim, un any si no hi ha relació comercial.",
        ],
      },
      {
        h: "3. Comptes dels restaurants",
        blocks: [
          "Dels usuaris del panell tractem el nom, l'email, la contrasenya xifrada o la vinculació amb Google, el rol a l'equip i els registres d'accés i seguretat. Finalitats: prestar el servei, mantenir la seguretat del compte, enviar comunicacions de servei (verificació, recuperació de contrasenya, invitacions) i facturar. Base legal: l'execució del contracte i, per a la seguretat, l'interès legítim. Conservem les dades mentre el compte estigui actiu i, després, durant els terminis legals.",
          "També guardem la data i la versió de les condicions i del contracte d'encàrrec que s'accepten en l'alta, com a prova de l'acceptació.",
        ],
      },
      {
        h: "4. Si has reservat en un restaurant",
        blocks: [
          "El responsable de les dades de la teva reserva és el restaurant. Taula Plena les tracta per compte seu com a encarregat, segons el contracte d'encàrrec que signem amb cada restaurant. La política de privacitat del restaurant s'enllaça des del formulari de reserva. Per exercir els teus drets, adreça't al restaurant; si ens escrius a nosaltres, li farem arribar la petició.",
        ],
      },
      {
        h: "5. Destinataris i proveïdors",
        blocks: [
          "No venem ni cedim dades. Fem servir proveïdors que les tracten per compte nostre: allotjament ({{hosting}}), enviament d'emails (Resend), pagaments (Stripe), SMS i WhatsApp (Twilio) i inici de sessió amb Google (Google Ireland Ltd.), amb contractes d'encàrrec i, si cal, clàusules contractuals tipus per a transferències internacionals.",
        ],
      },
      {
        h: "6. Galetes",
        blocks: [
          "Només fem servir galetes tècniques necessàries per a la sessió i la seguretat. No fem servir galetes publicitàries ni d'analítica de tercers.",
        ],
      },
      {
        h: "7. Els teus drets",
        blocks: [
          "Pots exercir els drets d'accés, rectificació, supressió, oposició, limitació i portabilitat, i retirar el consentiment, escrivint a {{email}}. Si creus que no hem atès bé la teva petició, pots reclamar davant l'Autoritat Catalana de Protecció de Dades (apdcat.gencat.cat) o l'Agència Espanyola de Protecció de Dades (aepd.es).",
        ],
      },
    ],
  };
}
