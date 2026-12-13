// Paiement USDC sur Solana avec Phantom : 70 % à la fille, 30 % à Cheat Milk, en une seule signature.
// Utilise la bibliothèque solanaWeb3 (chargée depuis jsdelivr) et le wallet Phantom.
(function (racine) {
  const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
  const ATA = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL';
  const MEMO = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'; // programme Memo v2
  const SYS = '11111111111111111111111111111111';
  const BUDGET = 'ComputeBudget111111111111111111111111111111';
  // Limite de calcul et petite priorité : Phantom simule mieux et la transaction passe plus vite
  function budget(W, ix, valeur, octets) {
    const data = new Uint8Array(1 + octets); data[0] = ix;
    let v = BigInt(valeur);
    for (let i = 0; i < octets; i++) { data[1 + i] = Number(v & 0xffn); v >>= 8n; }
    return new W.TransactionInstruction({ programId: new W.PublicKey(BUDGET), keys: [], data });
  }

  function adresseJeton(W, proprio, mint) {
    return W.PublicKey.findProgramAddressSync(
      [proprio.toBuffer(), new W.PublicKey(TOKEN).toBuffer(), mint.toBuffer()],
      new W.PublicKey(ATA))[0];
  }
  // Crée le compte USDC du destinataire s'il n'existe pas encore (sans erreur s'il existe)
  function creerCompteSiBesoin(W, payeur, proprio, mint) {
    return new W.TransactionInstruction({
      programId: new W.PublicKey(ATA),
      keys: [
        { pubkey: payeur, isSigner: true, isWritable: true },
        { pubkey: adresseJeton(W, proprio, mint), isSigner: false, isWritable: true },
        { pubkey: proprio, isSigner: false, isWritable: false },
        { pubkey: mint, isSigner: false, isWritable: false },
        { pubkey: new W.PublicKey(SYS), isSigner: false, isWritable: false },
        { pubkey: new W.PublicKey(TOKEN), isSigner: false, isWritable: false },
      ],
      data: Uint8Array.of(1), // CreateIdempotent
    });
  }
  // Virement USDC « transferChecked » : 12 + montant (u64) + décimales
  function virement(W, payeur, proprio, mint, montant, decimales) {
    const data = new Uint8Array(10);
    data[0] = 12;
    let m = BigInt(montant);
    for (let i = 0; i < 8; i++) { data[1 + i] = Number(m & 0xffn); m >>= 8n; }
    data[9] = decimales;
    return new W.TransactionInstruction({
      programId: new W.PublicKey(TOKEN),
      keys: [
        { pubkey: adresseJeton(W, payeur, mint), isSigner: false, isWritable: true },
        { pubkey: mint, isSigner: false, isWritable: false },
        { pubkey: adresseJeton(W, proprio, mint), isSigner: false, isWritable: true },
        { pubkey: payeur, isSigner: true, isWritable: false },
      ],
      data,
    });
  }
  function memo(W, payeur, texte) {
    return new W.TransactionInstruction({
      programId: new W.PublicKey(MEMO),
      keys: [{ pubkey: payeur, isSigner: true, isWritable: false }],
      data: new TextEncoder().encode(texte),
    });
  }
  // p = réponse du serveur (action « preparer »)
  function construire(W, payeurStr, p) {
    const payeur = new W.PublicKey(payeurStr), mint = new W.PublicKey(p.mint);
    const cm = new W.PublicKey(p.wallet_cm);
    const tx = new W.Transaction({ feePayer: payeur, recentBlockhash: p.blockhash });
    tx.add(budget(W, 2, 120000, 4));  // setComputeUnitLimit
    tx.add(budget(W, 3, 20000, 8));   // setComputeUnitPrice (micro-lamports)
    if (p.creer_cm !== false) tx.add(creerCompteSiBesoin(W, payeur, cm, mint));
    if (p.wallet_fille && p.part_fille > 0) {
      const fille = new W.PublicKey(p.wallet_fille);
      if (p.creer_fille !== false) tx.add(creerCompteSiBesoin(W, payeur, fille, mint));
      tx.add(virement(W, payeur, fille, mint, p.part_fille, p.decimales));
    }
    tx.add(virement(W, payeur, cm, mint, p.part_cm, p.decimales));
    tx.add(memo(W, payeur, p.memo));
    return tx;
  }
  // Paiement en SOL : deux virements simples (70 % fille / 30 % Cheat Milk) + mémo
  function construireSol(W, payeurStr, p) {
    const payeur = new W.PublicKey(payeurStr);
    const tx = new W.Transaction({ feePayer: payeur, recentBlockhash: p.blockhash });
    tx.add(budget(W, 2, 60000, 4));
    tx.add(budget(W, 3, 20000, 8));
    if (p.wallet_fille && p.part_fille > 0)
      tx.add(W.SystemProgram.transfer({ fromPubkey: payeur, toPubkey: new W.PublicKey(p.wallet_fille), lamports: p.part_fille }));
    tx.add(W.SystemProgram.transfer({ fromPubkey: payeur, toPubkey: new W.PublicKey(p.wallet_cm), lamports: p.part_cm }));
    tx.add(memo(W, payeur, p.memo));
    return tx;
  }
  racine.CMSolana = { construire, construireSol, adresseJeton };
  if (typeof module !== 'undefined') module.exports = racine.CMSolana;
})(typeof window !== 'undefined' ? window : globalThis);
