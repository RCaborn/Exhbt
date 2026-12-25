/**
 * Two coastlines for a map whose file has none of its own: the world, for places on several continents, and Great Britain and Ireland, for places far enough
 * apart there to have a coast near them. Both are Natural Earth's (public domain), thinned to what a graph can show. Each word is one outline: steps of
 * longitude and latitude, packed as Google's polylines are, in tenths of a degree for the world and in hundredths for the islands ("!" stands for a backtick).
 */
const WORLD = String.raw`ji@r!@u@PFH\ETLrAUn@a@gAXc@_@]X {yAnXy@@Lf@^JXm@MG ckBpXWFTr@^DP!@j@L!@GEUeAi@m@q@CF clBrUk@!@a@Cp@fAP@B]TGQi@h@y@a@NEP noBjIs_FBLBMKn_FGBJ i^nGEh@L?r@vD!@LZKJiASW?mAaA_@]s@Q^ wxArGc@VSnAo@ZQd@S@o@hAIf@LdAdAzB|@VXUZPz@ORe@\IAWZPSo@b@f@!@m@z@UfBLn@!@jA@d@TZA^OOg@ViAXo@IFFQOLNe@Ms@ALq@c@sASi@aAQLFIk@o@[Gq@VSq@g@GNOKCy@TWEIH\r@}At@UYWqBU|@ {bAfCk@EaBd@dBEfBWMSq@P yrAVE^UJOUg@K}Bj@[^_@JFXeA~@v@Id@g@XIh@!@dAW\DUUNe@rAe@LJRYa@K\?!@Ye@Ia@N gmA[\VdA?M^o@Ob@Xa@bAR?IOV@Hg@LDAr@RAAe@LMWcAQMg@Fm@I caAtBT?h@a@pCaEk@D}@|@U?i@f@FNu@n@Dv@ uhAc@UPV@!@~AV@^S|@CVaAM_@MDs@[iAkAq@\d@j@KZ _nAgDAVDPFSFH?VVKJ_@NDPD_@]EHa@O@OSZ wq@{BPBFOC{@MHSb@JX yjAqJQ?EZNV?^m@HAXNIt@QGKPIB[GFGq@K? jl@mKs@Da@Rt@DFL|@Mk@GTQOE xp@gMmBp@fAFMIj@Wp@S~@Lu@Ys@F cwAeVLf@|@HZTLUpALSNXh@Xm@_Ai@}@ASc@MHg@[Io@]OIj@Ph@ }xAsZ[CCTl@X^MHTT?g@oAe@Z !b@u^LPaAJGp@TA?SVPPMz@?e@}@g@QLP wxAu^U!@\EJZQb@NKJL?gAFiASUQhA fCu_@~@HEi@i@We@HTl@ z@sc@TRi@AT!@_B!ADZnCTo@Wd@KUEFW]@CKd@OBSJHJ]Wc@g@? !Hqh@QZdB^pAISGj@Ic@Ch@IKM}@JyBO noBcj@qBt@DOu@Bg@Pr@JHTjBUDMVB@P_!F?r@Fc@l@lBJbAb@ZMjBL\!@WJTt@!@JfA!APsB{CuAO]vAh@NYr@Fp@^OLhAD?M\CvCLlCtA}@Pa@G]f@~@tB!Ax@ZJVI~AdAg@z@F!@r@LFm@OCj@WK]RE~@RU]JIfA!@HH[XeAAAJZBd@b@u@~@JROPF^z@hAv@!@dBZFTH??UZEr@d@BL_AjAGd@@!@nA|@@Y^MP_@b@GCOP?PrAkAhAWrAv@]XiA^e@BJIgA^mBb@VVEAk@x@{AP?BR!ADHXtAfAd@LFlBn@n@nA_DPkBh@HXWAMx@s@!BDpAKP[b@J~@[Zk@h@@w@fBCWKBCb@k@Ao@m@Gj@e@JUXf@h@@Xn@!@x@NBNdA^fBZNsAfAyAJo@lAwAE[Rd@\m@aAvBBN[TKbAc@t@oAdAJLe@XaC_@@Z!A~BrCfCTh@HVMPB!@Yl@ElALZhBhAMtAx@^@r@n@v@tAv@~@?z@PZQ?k@z@{APcBp@oAGiA[o@FcAXgA|@mASsAXa@ZDVB^g@^?|A^r@IbANvAy@n@gAb@YRq@U[Gg@PkAs@wA_BgAEu@o@]Sa@iAJiA[_DO_@HN|@oDdASM?W[KsCd@i@Mw@Jk@gACi@hAJ!BKZw@{@a@e@@o@Q_BTi@AYSbB_Ao@i@pARYVn@LZQOOr@Iz@nAU\n@P\MVBCLXE[r@PCA\L?|@mAA[~BoANDEXuBlA^CC\RPLg@!CwAn@XbA?@Vj@PLl@j@f@l@?RNTSn@?HyB[MyBDIKCg@bAu@{@@DWQHm@OcA{@cAGGgAi@KEVXRY\_@I_@LeAUi@H_@OEk@QG_@NNk@sBORIfBL^QCq@mAe@\QxB!ALZa@Vf@ZPr@z@Lp@qAf@Vt@ELcA{G{CsD[}@LBPSEcDf@D^fCEa@j@i@HCWo@Jq@g@e@FHq@w@F?\sCk@BLiBMUJM_@}Cb@b@y@_Ag@y@NFvBu@_@f@gA_@[a@^WUmAJRe@}BEGWoGYgAYw@VmAC{@P|A^qAPi@IwCNAMiA@uAv@SSwCDKYsDJeAZwBAe@\iCCc@PQ[aDLb_FF u]yXYR\\EV}@P_@IRiAc@ARUPRDa@j@c@u@MCQBMb@AxAn@o@!A pw@mj@?RYOe@h@c@u@y@BYh@f@Vp@C\b@tBv@\|@]@Q!@gEf@Cb@k@h@Y[Vi@aAc@f@m@WUNo@uAAsAXEh@_@N}@i@w@nAyA!@_@p@tAd@~B?|AbAwBo@QHPJKd@{@DSUMTnBn@NSc@Ot@Bz@ZLZOLhALc@?h@@Pd@JKGTNVHe@ARLAYr@nBrAWxAD!@XMV_AVSRHXOv@@?RRBfAKv@ZNPHbB_@|@e@Vo@KWKIa@_AIb@nBmAA_@LFrAo@l@c@Ow@Re@q@]A_@WMDNLCl@MOFUWGEOa@^aAH{@KNDEH_@HAN_@Jg@f@}@Bu@^Yp@Fb@c@@?ROKy@RET{ABw@d@_@DQj@F!@fApAJ~A^nATTr@Fz@\XjA!BpBn@Hj@S_@z@n@b@|@@Fj@n@@AR]H!@PF\!@JDLg@PdAdAQ!@r@HJRdA_@LgA]c@\EWq@WFIi@LEDXJCUmAFi@k@_BW{FB]TQxAw@jAsC\U@[_@g@VIAUOe@WKc@o@TyAZKPNIJPDBKn@K\a@@HJE?Wb@k@hAKdAm@d@HhCs@f@_@C]L[zB{BPk@!@KA^iBjCJFj@e@@Yv@a@QQXSb@cA!A_@jAqBIgBNu@_@BIPBe@zAc@F]|BsBbGw@PPhANUi@zChB~B^mC_AMYbBBAQd@Cl@a@]_@kAM?SrAF|@YgAQw@HdBm@kE{@qKp@eCYMFSMm@R[MANw@G}BPYHZHkBASJMYi@A{AV}@CMO_@Xe@c@l@SYc@}An@ jfAul@HFgABWIa@XB[{@FuA|@^@EL|AEzBJv@MVOaBGlBAc@O!AE]UiAG bu@wl@OLeAY]!@{@MiA\e@EuA\QPb@HiCb@f@d@pAYaAx@DLjASs@b@~ASjAc@jA@MMmACUk@xBq@l@HrCM\c@wA_@NJ hjAsk@r@Hv@SSo@cAAwBPbBh@ }b@ek@jAAj@WqA}@oBWyCCnEj@|@d@i@!@ xi@}r@cCLjH|@]NfBl@pDEW[aAFz@QUe@eBCrB?nA[uFWwE? |Oes@}BNrELiDADPsCMgAJzCTm@@N|@~@Fm@l@rARYTp@A{@^!@Bf@QPVqA@|IzAz@v@Jr@x@Ox@IxA}Aw@kAjADEW{@BvAU\{@nA[nC?x@Q{AG~BSuCSl@MyCe@eEGuBLU]eIE`;
const ISLES = String.raw`be@imIDDDAD@KB?FOB@@JCRFIFMB?NMRBRKHHFBJLFBLLNAV\Z@LBCN?ACF@GD?DIBGEBBMJHJDACCB?BBH?CA@AVDZGP@IIDBH?CJTHB?IGRWEL@DE@LFN@EGH?CBFAHDp@?XH@CB?DFEAKBFB@FVB@DTABE@FJDGB@@VB@FTBV?CGKCD?AEB@NA?AZBSBBDI?ABD@E?@DHFPFFCAB@@DEH?KBFFAFFGd@?MB@H\CFFFBJCN@HAA@BBJ@?@FBD?@CNFD?EED?IGLF?IFA@BR@@BHBHEJFC@TBBGw@WF?f@JJ?q@U[CCGNA?CFAAFNFn@B^JP?FBAEQC@ED?AAQAGEF?CCQE@BC?CGM@BCMG_@Ib@DRHBCr@NAAREGAAC@EFATJ?IHA@E]E?CJCIC@C[GSAGCCEADE?CMK@OABAEAf@??F?CFAd@DDCB@FCD@GBRCABN@B?BIEC@AIC@@GBAKIAGEUCAHK?IEACBCI??JK@O@GECBMAZE?CI@DAEA?MVEg@IICK@@CDAEMc@@ECg@?e@I?@G?IEi@Ch@CACBGEENDXXR@FBFAIG\DPEDED?EDZFBBl@BWEg@W@CYCAI[YXAQMW[C?QFKCE@?CJCKAKBFCG?CAIDBEMG^?QADCIANCjADTBJEAEHH@OG?CCFCICL?AHFA?IPNL@DCJ?AGSEDACCNBEED@DA@FF@J?DEX?GGK@EAFEM@AARADIJ?CCM@?CUBEANGG?O?MC_@B@AL?XG?UWEG@c@CHCKGDACEd@?\FFCGG@EKAMF?EBCB@BGHC?GGABAIEH?FFD?BABCOCLKGALE@DD?ABH@CFD?EDHA@CMSHAGGKEIDM?@DH@DA?BMBGE@EGCMBDCG?LC@EIAOBi@?WBICMBABE??DC@@BIDCF?KICGKU?ODSCCBKAULKATICCY?RE?AG@ACZA?Ce@M?IEDm@IJCIEIME@CGVBHB?ED?ZLMG@CB@?CFFDELBTABCRCACBCIA?CUGc@@LA?CI?GDE?\KMEC@[@HEACK?DCFA?BD?FE?EI@EAPIG?CEIGCFEEBIGIM@MABFc@SCBFDQCADGAFDG?CCDKMGBJSDCLEIDMB?AHNGEIG@KEGD?HIBGJ@DRFO@VP]OKACEDECGPOEE@GI@ACK@KCEDK?PK?CHCAAc@FOJc@FA@?Bl@NPPi@?MQCKMDYAe@ESGIBMAUDOAK@KFBRQDBJOBQPCHOFNKCCE?IDAFFJTDHDFFCBMGQEK@WAEBEJEDAHGDDRDBC@DBNKGKDMRID?BFQBF@E@AJDJHDYEE@AFFHNHBCJ?VBFXZJJ?@ACA!@G]PDDj@G@VIDO@BFGBDFAPMJODAFBH vSi_JQ@cASQDFJE@GDU@OFLHXFb@A!@NHJL?PDN@^EP?\KB?a@RQAc@DM?E@c@@GB[COG@CIEe@?KF@BI?CAg@Na@BABIBs@l@GAEDB@M?MB?HGJ?REH@FKP@FGLWV?LO\UHB@EFHBA@EACBAGGD}@Jm@NGJMHOVQDIJ_@HPDJJMVy@r@?JDBEINET@JA\Sx@DDCJ?PDG@MCQDGAi@CQPQFI@]NI@CFOHQ^CNBJb@N\VS?KDOJO?ID?CKIGQGEa@Ew@FGAFA}@FWFo@TKHIRCZP!@HH?LHVPDBAZVJITGEDOB?BXALBi@??BNHMBCC@FTHT@NKBDLDBDDBLALBKDa@ICJFJG?DD\JVANDHAJ@DFHBMACCKAa@@AFL?NDCBY@@EEAGJi@@WC_ACE@BFH@EL?NHHXDJBN@JDJJAJD@\EF@ZLp@FRL\Ax@MR?XD!@?^DDADHVIIEHCB@ACB?N?FJB?BAEIP?EB?DB@~@[]P?DR@ABN@D?FFXCNBPANF@CLABCFFGAGDI??DC@DFV?NCn@EF@BD?BEDBDDKh@S!@GZBJ?LDFAPBFDLBHAHIGLHFBHAJF?DDEBG@FHFA@DHBDPJ@HAB@!@UJBF??CJEACJABGEGF?FBAFJ?CBO?F@I@@FJGPA\Fb@@BCLBABDB@FJ@RDHJBIDA@FCBNFI@ADFHH?FHHEJQ!@ILB?DBBTBDABEEABGCEc@KMDIIMAa@S?ISEEQCEIACFAAOBNG?GYAGMQGCEKEEG@QEUi@@UOHMI?BGOCgAGgAFGBgAEADCEBSE?EIBAECE@WQOC[WCGSMMC@E?BNBl@\\FN@FCd@TABBDF?LBt@ERMF@FCDMLK\@@BCDH@BCB@HAHDF?NC?KIECDYCCGFBPET@LIM?HA@IDDFAABD@d@@D@DLDAB@R@NFNCDA?EH?@CM??AI?]CFIIGRBC@CDBBN@^ADD?CLC[I@ORCPBCKa@GECCIUBIA@AO@?EKAKII@?EEAY?[MKAUKKIGKG[G@MER@LKAIWOJ@RO?CEA@KMEBABBBCD@N?TDP?HFBBADD@NEDBX@CG[SOA_@QCOC@[WKAI?o@KHIUBIDW?m@KO@g@TAITUYIIBMTKBYC?CICJ@FBXE!@e@?EOOWQP?JE@[GCUCC?EC@AGGLBBGWOHMGCAGZRJAFMBJNL?FRI@KEAAODFABN@RQ?Mj@_@Wi@MGIWGCG@IAJCGCMAQBSCL?MET@hACD@FC@VZ?BBLA@@?EFHEBZHF?FA@IDBADF@PKAGLDPEFGDFEFG@CD@PDBVCRMb@KBEJARJQVAJRE?MDA@E^UBMAKIAAAIHAJG@AAHUGU[OGUKGCGSGEIDGF?CCBIXEAATKKID_@GEIAYD_@@EAd@ETKJKKPL?BOW[RRDA@ID?EP?PLAIFLPJADOHIB@IRNG@EJNGJTEDI?Q[WSEKMSECEZHFHXHNLD@DFJ?BC@NE?CNOJADXLFLEJD@BPNHOJ@@RHJ?H@HABMOM?UIO@EIEEGQIIKZPJGBIUORFDEYWJBJPBAAGWWI@DGIKRHKO@AMEBANBEQUCP?OO[AU?]UZR\AD@DGHD@AGKMBWGVDHAIMKGBASEM@]G^BNCWSTJFHLBbAd@PGCEFDLAZM@COAQBDEUGUBUCV@PC\Ff@EJBHADEKG]?ICYDFEY?LEBCWAMEDAFDHAGEb@?MADCKQQAIFI?UCT@JCAEJ?HCMKMAQD_@ABAV@HCPEIK@AKGG?QHGAPIKGD?TFNAJ@@COIG@UEGCAETJNAECBENJR@?QHA@GEQI?[L?C[ANCLBRQHACKKAGBACDCRA?QEGO?GNIBBCG??GJMGEK@@DMDE@GKg@JRILC?CC@?AMDGAKBYLDGVIEC@CPCNIJ?CCFECCG@CBM?CC?GB?KCJAPSSBOCG@GCKBM?MDHEIANAF@HCLMEMODG?FEF?AABAKAI@TI?COEGQ]DGFBFGQWHRT]MIKYDJR]QEAMD@AEC[AIGCDU?Q?i@KK@ABOAQ@ACJEEEGDYAKBY?TXADI?C@NRPJ!@HXPx@VFHZF@BNC?BK@EBBFJ?FBTCN@PIOJSAKDACSDKCKDWKC@@Df@XD??CBCXHV@BBPHBDk@SSBQEBDPLA@J@@BN?I@FFI@a@MHEo@?_@KKA@BG?BEM@IIOAW?i@HQAMC_@?E@MAYDEAM@MAE@EEQBOCY?EBG?SLENGDBBC@PNXLR!@EDZZ?LZVPFP^d@PFDBAz@Db@NN? uDi!IEDDBVAHE@AGG[F l^m{IADPKDKFCBIEAQFIJCHBB jl@gfJ?@K@J@IBNBTC?EEEU@ vE}{HCDRD@HTBj@QH@B?KIQC?@C?OIi@FEB f}@epIG?FLJEF?@KV@NAICEEIBOCO?GDB??F x[{pI@AF@FEJDD?IKESSGOU[GG?DJMJPLAB^RF@BD t^}yIB@AFFBR?NCFC?MHG?KEGMC@AS@IJAJGBBHI@ td@i{IAHFB?ALFP?@DJBB?@IOEFGFCMKHAHBFHLHFA?GIKDAEKWG@FEDAI_@MGZML fc@u}IIEKA?FHD\d@JD@JL?DABUe@KP@@GMIWI hl@ieJKBLLP?OBAF@DN?M?KDBBNAD@LOAGFCKMFOOCQFF?ODH?RIB@CDWB pk@igJKBDBLEH@KFK?DBTBBCHBa@?BF\?FEEAVEB@NCKMQ?B@A@QIBDM@BASEABB@K@ hSmnJWCNDP?NQF?AGKCSDONND !PqoJCFLBFDTCHKFBJ?A@D?B@N?FEEIBG@DD?ADDDJEBGIUQC_@DC@B@OD?@L@LHA?K@IEEBIAEBCA@BE@OC?BJBGBE?DEMA dEkzJ?JLCIFJ?KFDDCHNC@@ABDAFE?WE?ADE?DGGOCBEAI??D tDgzJJAGO@EMIAFDBEAGIIBABD?E@HBABB?C@HDEFP? ri@k!JOAABZH@FNCDGa@G nf@scJMDBBE?FJJ@VKKGOC rXelIK@JHRDBFVHL?AKHDFENQ?UCAWES@IBORK?CCC@ pb@u_JEDF@FCFFOATJF@DCEABCd@LFAf@DJE?GMAGFCCB?K?a@IXBHCKKWCCCBCTBJGRAHCICDGKAE@ACMCQ@?BE?MPa@@EDI?EFE??BF? ~g@meJXAPSK?DEECULAEDECAI@FGHACE@Ec@RGABDGEQJNQEGFABIUI_@TCTBHFFKC@HGDHBO?E@FBMAQBABC@WGW@FNPBBHXNN@BEGKIGSE\BHKCDLLFM@@FA?BZBGGL@DEECJ?LMKCUD@APGH?AABA?EJB?GFDAF lj@{gJD@\SEACDQIOAHEOAI@FCEC!@CREKC@CWCV@EABACCHBDGBCGIBAQADA?ECAWBD@A@MPDKCCMAKDECDABEB?DEACBASI_@Ey@[I@INHHIBNF@BJB@DF?CBO?WG@FLF!@EELL@HDFAPBG@a@EGHD@I@LFXCQHHDF?ABB?LGAFFAHMGIOAR?LJQLB@EFXCBBI@CFH?ABLCABHBC@NF zEsxJECEAPLA@IE?FR@SDLD?@I@JBFC?BD@G@BBGCDHGA@BEBLB@DIFDBD?CHHAD\@CB?ACNCCGG?DEE?K[DGCCF?GMJFDEHCKH@@FA@DB?BBNEKEDCFD@CJ@HADIEEK?IB@CG@@AIACF?EGCKFCCBACEOANA?EDBDACEJA@KDD?EX@AEG?EIMHO?REMG@EI?IBCIAFHLC?BFI?NPIACEM?JEEA?@GEMLNBGA@BGACBGG?@`;

/** Northern Ireland, coast and border, packed as the islands are. */
const NI = String.raw`hl@ewIc@DU_@g@By@MiAFUl@{@d@j@b@_@Mi@BU!@L\Le@RIHFQBN!@YE?RNHf@?FXZJt@K~@J@Y\El@i@!@LEVVPBG@Jz@Ep@MBOv@]_@SU@c@Mj@SmAG[s@]M`;

/** Seas, each with the spots its name may stand at, best first. */
const SEAS: Record<"world" | "isles", [string, ...[number, number][]][]> = {
  world: [
    ["Pacific Ocean", [-160, 8], [-130, -25], [170, 28], [-140, 35], [-110, -40]],
    ["Atlantic Ocean", [-38, 28], [-18, -28], [-30, 45], [-25, 5]],
    ["Indian Ocean", [76, -22], [85, -38], [68, -5]],
  ],
  isles: [
    ["North Sea", [1.2, 56.4], [0.6, 55.3], [2.2, 54.6], [2.6, 53.6]],
    ["Irish Sea", [-4.85, 53.8], [-4.7, 53.4]],
    ["Atlantic Ocean", [-9.6, 56.6], [-8.6, 50.6], [-11, 53]],
    ["English Channel", [-2.6, 50.15], [-0.6, 50.35]],
  ],
};
export type Coast = { lines: [number, number][][]; seas: [string, ...[number, number][]][] };
const made = new Map<string, Coast>();
export function coastOf(which: "world" | "isles" | "ni"): Coast {
  const had = made.get(which);
  if (had) return had;
  const unit = which === "world" ? 10 : 100,
    lines = (which === "world" ? WORLD : which === "ni" ? NI : ISLES).split(" ").flatMap((w) => {
      const v: number[] = [];
      let n = 0,
        shift = 0;
      for (const c of w) {
        const b = (c === "!" ? 96 : c.charCodeAt(0)) - 63;
        n |= (b & 31) << shift;
        shift += 5;
        if (b < 32) {
          v.push(n & 1 ? ~(n >> 1) : n >> 1);
          n = 0;
          shift = 0;
        }
      }
      // The pen is up where Asia is cut at the edge of the sheet.
      const out: [number, number][][] = [[]];
      let x = 0,
        y = 0;
      for (let i = 0; i + 1 < v.length; i += 2) {
        const a = x;
        x += v[i]!;
        y += v[i + 1]!;
        if (i && unit === 10 && (Math.abs(x - a) > 1800 || (Math.abs(a) >= 1799 && Math.abs(x) >= 1799))) out.push([]);
        out.at(-1)!.push([x / unit, y / unit]);
      }
      return out.filter((l) => l.length > 1);
    });
  const c = { lines, seas: which === "ni" ? [] : SEAS[which] };
  made.set(which, c);
  return c;
}
/** Longitude and latitude on a national grid, Great Britain's or Ireland's, in kilometres. Good to a couple of hundred metres, which no coast here shows. */
export function onGrid(lon: number, lat: number, irish: boolean): [number, number] {
  const [a, b, F, la0, lo0, E0, N0] = irish
      ? ([6377.340189, 6356.034447, 1.000035, 53.5, -8, 200, 250] as const)
      : ([6377.563396, 6356.256909, 0.9996012717, 49, -2, 400, -100] as const),
    R = Math.PI / 180,
    p = lat * R,
    p0 = la0 * R,
    l = (lon - lo0) * R,
    e2 = 1 - (b * b) / (a * a),
    n = (a - b) / (a + b),
    s = Math.sin(p),
    c = Math.cos(p),
    t2 = Math.tan(p) ** 2,
    v = (a * F) / Math.sqrt(1 - e2 * s * s),
    rho = (a * F * (1 - e2)) / (1 - e2 * s * s) ** 1.5,
    h2 = v / rho - 1;
  const M =
    b *
    F *
    ((1 + n + 1.25 * n * n) * (p - p0) -
      (3 * n + 3 * n * n) * Math.sin(p - p0) * Math.cos(p + p0) +
      1.875 * n * n * Math.sin(2 * (p - p0)) * Math.cos(2 * (p + p0)));
  return [
    E0 + v * c * l + (v / 6) * c ** 3 * (v / rho - t2) * l ** 3,
    N0 + M + (v / 2) * s * c * l * l + (v / 24) * s * c ** 3 * (5 - t2 + 9 * h2) * l ** 4,
  ];
}
