// SynBioX Knowledge Library: editorial, textbook-level content written for SynBioX.
// "Relevant research" for each topic is retrieved live from Europe PMC at view time.

export interface Topic {
  slug: string;
  title: string;
  category: Category;
  definition: string;
  explanation: string[];
  keyPoints: string[];
  related: string[];
  researchQuery: string;
  visual?: { label: string; href: string };
}

export const CATEGORIES = [
  "Molecular biology",
  "Genetics",
  "Immunology",
  "Neuroscience",
  "Cell biology",
  "Biochemistry",
  "Microbiology",
  "Research methods",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const TOPICS: Topic[] = [
  // ---------------- Molecular biology
  {
    slug: "central-dogma",
    title: "Central dogma of molecular biology",
    category: "Molecular biology",
    definition: "The principle that sequence information flows from DNA to RNA to protein, and not from protein back to nucleic acid.",
    explanation: [
      "Francis Crick stated the central dogma in 1958. DNA is copied into DNA by replication, transcribed into RNA, and messenger RNA is translated into protein by ribosomes.",
      "Exceptions refine rather than overturn it: retroviruses use reverse transcriptase to copy RNA into DNA, some RNA viruses copy RNA into RNA, and many RNAs never become protein but act as regulators or enzymes (for example ribosomal RNA, microRNAs).",
    ],
    keyPoints: ["Replication: DNA → DNA", "Transcription: DNA → RNA", "Translation: mRNA → protein", "Sequence information does not flow from protein back to nucleic acids"],
    related: ["transcription", "translation", "dna-replication"],
    researchQuery: "central dogma molecular biology",
    visual: { label: "Explore the DNA double helix", href: "/visual-lab/?tab=dna" },
  },
  {
    slug: "dna-replication",
    title: "DNA replication",
    category: "Molecular biology",
    definition: "The process by which a cell copies its DNA before division, producing two double helices that each contain one original and one new strand.",
    explanation: [
      "Replication is semi-conservative, as shown by Meselson and Stahl in 1958. Helicase unwinds the helix at replication forks, and DNA polymerases add nucleotides only in the 5′→3′ direction, so one strand is made continuously (leading) and the other in short Okazaki fragments (lagging) that ligase joins.",
      "Polymerase proofreading and post-replication mismatch repair keep the error rate extremely low, roughly one mistake per billion bases copied in human cells.",
    ],
    keyPoints: ["Semi-conservative", "Polymerases synthesise 5′→3′", "Leading and lagging strands", "Proofreading and mismatch repair ensure fidelity"],
    related: ["central-dogma", "mutation", "cell-cycle"],
    researchQuery: "DNA replication fork",
  },
  {
    slug: "transcription",
    title: "Transcription",
    category: "Molecular biology",
    definition: "Synthesis of an RNA molecule from a DNA template by RNA polymerase.",
    explanation: [
      "In eukaryotes, RNA polymerase II transcribes protein-coding genes after general transcription factors assemble at the promoter. Enhancers and silencers, often far from the gene, recruit activators or repressors that tune how often transcription starts.",
      "The primary transcript is processed: a 5′ cap is added, introns are removed by the spliceosome, and a poly(A) tail is attached. Alternative splicing lets one gene produce several protein isoforms.",
    ],
    keyPoints: ["RNA polymerase reads the template strand 3′→5′", "Promoters, enhancers and transcription factors control initiation", "Capping, splicing and polyadenylation produce mature mRNA"],
    related: ["central-dogma", "translation", "epigenetics"],
    researchQuery: "transcription regulation RNA polymerase II",
  },
  {
    slug: "translation",
    title: "Translation",
    category: "Molecular biology",
    definition: "Decoding of messenger RNA into a chain of amino acids by the ribosome.",
    explanation: [
      "The ribosome reads mRNA three bases (a codon) at a time. Transfer RNAs carrying specific amino acids pair their anticodons with codons, and the ribosome's peptidyl-transferase centre, made of RNA, joins amino acids into a polypeptide.",
      "Translation usually starts at AUG (methionine) and ends at a stop codon (UAA, UAG or UGA). The genetic code is redundant: 61 sense codons specify 20 standard amino acids.",
    ],
    keyPoints: ["Codons are base triplets", "tRNAs deliver amino acids", "Start codon AUG; three stop codons", "The ribosome is a ribozyme"],
    related: ["transcription", "protein-folding", "central-dogma"],
    researchQuery: "ribosome translation mechanism",
  },
  {
    slug: "crispr",
    title: "CRISPR-Cas genome editing",
    category: "Molecular biology",
    definition: "A set of tools derived from a bacterial immune system that use a guide RNA to direct a Cas enzyme to a matching DNA sequence.",
    explanation: [
      "In bacteria, CRISPR arrays store fragments of viral DNA that guide Cas nucleases to destroy matching invaders. Cas9 from Streptococcus pyogenes, programmed with a single guide RNA, cuts both DNA strands next to a short PAM motif; cells repair the break by error-prone end joining (often disrupting the gene) or by templated repair.",
      "Newer variants avoid double-strand breaks: base editors chemically convert one base to another, and prime editors write new sequence using a reverse-transcriptase fusion. Off-target editing and delivery remain active research problems.",
    ],
    keyPoints: ["Guide RNA provides specificity", "Cas9 needs a PAM next to the target", "Base and prime editing avoid double-strand breaks", "Off-target effects must be measured"],
    related: ["mutation", "gene-expression", "bacteria"],
    researchQuery: "CRISPR Cas9 genome editing",
  },
  // ---------------- Genetics
  {
    slug: "mutation",
    title: "Mutations and genetic variants",
    category: "Genetics",
    definition: "Changes in DNA sequence, ranging from single-base substitutions to large rearrangements of chromosomes.",
    explanation: [
      "A single-nucleotide variant can be silent, change one amino acid (missense), or create a premature stop (nonsense). Insertions or deletions that are not multiples of three shift the reading frame.",
      "Germline variants are inherited and present in every cell; somatic variants arise during life and drive most cancers. Whether a variant is pathogenic is judged from population frequency, functional data and segregation in families, so many remain 'variants of uncertain significance'.",
    ],
    keyPoints: ["Missense, nonsense, silent and frameshift effects", "Germline vs somatic", "Most variants are benign", "Classification can change as evidence grows"],
    related: ["mendelian-inheritance", "dna-replication", "gwas"],
    researchQuery: "pathogenic variant classification",
    visual: { label: "See the sickle-cell codon in 3D", href: "/visual-lab/?tab=dna" },
  },
  {
    slug: "mendelian-inheritance",
    title: "Mendelian inheritance",
    category: "Genetics",
    definition: "Patterns of inheritance for traits controlled mainly by a single gene: autosomal dominant, autosomal recessive and X-linked.",
    explanation: [
      "Gregor Mendel's pea experiments showed that each parent passes on one copy (allele) of each gene and that alleles segregate independently into gametes. In autosomal recessive conditions such as cystic fibrosis, two carrier parents have a 25% chance in each pregnancy of an affected child.",
      "Real pedigrees are complicated by incomplete penetrance, variable expressivity, new mutations and genes that sit close together on a chromosome (linkage).",
    ],
    keyPoints: ["Alleles segregate into gametes", "Dominant, recessive and X-linked patterns", "Penetrance and expressivity vary"],
    related: ["mutation", "gwas", "epigenetics"],
    researchQuery: "Mendelian disease genetics",
  },
  {
    slug: "gwas",
    title: "Genome-wide association studies (GWAS)",
    category: "Genetics",
    definition: "Studies that test hundreds of thousands to millions of common genetic variants across many people for statistical association with a trait or disease.",
    explanation: [
      "Because so many tests are run, GWAS use a strict significance threshold (conventionally p < 5 × 10⁻⁸). Most associated variants have small effects and lie outside protein-coding regions, often in regulatory DNA.",
      "An associated variant is frequently only correlated (in linkage disequilibrium) with the causal one, so fine-mapping and functional experiments are needed to identify the actual gene. Results from one ancestry may not transfer to others.",
    ],
    keyPoints: ["Association, not causation", "Genome-wide significance p < 5×10⁻⁸", "Small effect sizes, many loci", "Ancestry diversity matters"],
    related: ["mutation", "statistics-basics", "mendelian-inheritance"],
    researchQuery: "genome-wide association study",
  },
  {
    slug: "epigenetics",
    title: "Epigenetics",
    category: "Genetics",
    definition: "Heritable changes in gene activity that do not alter the DNA sequence, mediated by DNA methylation, histone modifications and chromatin structure.",
    explanation: [
      "Methylation of cytosines in CpG-rich promoters usually silences genes, and chemical marks on histone tails make chromatin more open or more compact. These marks let cells with identical genomes, such as neurons and liver cells, maintain different identities.",
      "Epigenetic patterns are copied through cell division and can respond to environment and ageing. Whether they are transmitted across generations in humans remains debated, and popular claims often overreach the evidence.",
    ],
    keyPoints: ["DNA methylation and histone marks", "Maintains cell identity", "Responsive to environment", "Transgenerational inheritance in humans is uncertain"],
    related: ["transcription", "gene-expression", "cell-cycle"],
    researchQuery: "DNA methylation epigenetic regulation",
  },
  {
    slug: "gene-expression",
    title: "Gene expression and its measurement",
    category: "Genetics",
    definition: "The process by which information in a gene is used to make a functional product, and the amount of that product in a cell.",
    explanation: [
      "Expression is controlled at many levels: chromatin, transcription, RNA processing and stability, translation and protein degradation. RNA sequencing (RNA-seq) counts transcripts across the whole genome; single-cell RNA-seq does so cell by cell, revealing cell types and states.",
      "mRNA levels correlate only partly with protein levels, so proteomics is needed when protein abundance matters.",
    ],
    keyPoints: ["Regulated at multiple layers", "RNA-seq and single-cell RNA-seq", "mRNA ≠ protein abundance"],
    related: ["transcription", "epigenetics", "translation"],
    researchQuery: "single-cell RNA sequencing gene expression",
  },
  // ---------------- Immunology
  {
    slug: "innate-immunity",
    title: "Innate immunity",
    category: "Immunology",
    definition: "The body's rapid, non-specific first line of defence, including barriers, phagocytes, natural killer cells, complement and inflammation.",
    explanation: [
      "Innate cells recognise conserved microbial patterns (such as bacterial lipopolysaccharide or viral double-stranded RNA) using pattern-recognition receptors like Toll-like receptors. Activation triggers cytokines, inflammation and phagocytosis within minutes to hours.",
      "Innate signals also instruct the adaptive immune system: dendritic cells capture antigen and present it to T cells in lymph nodes.",
    ],
    keyPoints: ["Fast and broadly specific", "Pattern-recognition receptors", "Inflammation and complement", "Links to adaptive immunity via dendritic cells"],
    related: ["adaptive-immunity", "vaccines", "bacteria"],
    researchQuery: "innate immunity pattern recognition receptors",
  },
  {
    slug: "adaptive-immunity",
    title: "Adaptive immunity",
    category: "Immunology",
    definition: "Antigen-specific immunity mediated by B and T lymphocytes, which develops over days and produces long-lived memory.",
    explanation: [
      "B cells make antibodies that bind antigens directly. CD4⁺ helper T cells coordinate responses, and CD8⁺ cytotoxic T cells kill infected or abnormal cells that display foreign peptides on MHC class I molecules.",
      "Enormous receptor diversity comes from V(D)J recombination. After an infection or vaccination, memory B and T cells allow a faster, stronger response on re-exposure.",
    ],
    keyPoints: ["B cells → antibodies", "T cells recognise peptide–MHC", "V(D)J recombination creates diversity", "Immunological memory"],
    related: ["innate-immunity", "vaccines", "autoimmunity"],
    researchQuery: "adaptive immune response T cell B cell",
  },
  {
    slug: "vaccines",
    title: "How vaccines work",
    category: "Immunology",
    definition: "Preparations that train the adaptive immune system to recognise a pathogen without causing the disease.",
    explanation: [
      "Vaccines present antigens as inactivated or weakened pathogens, purified proteins, toxoids, viral vectors or messenger RNA that cells translate into the antigen. Adjuvants or the formulation itself stimulate innate immunity so that a strong adaptive response follows.",
      "Protection is measured in clinical trials against outcomes such as infection, severe disease or death, and can wane over time, which is why boosters are used for some vaccines.",
    ],
    keyPoints: ["Antigen + innate stimulation", "Several platforms, including mRNA", "Efficacy is outcome-specific", "Memory can wane"],
    related: ["adaptive-immunity", "innate-immunity", "viruses"],
    researchQuery: "vaccine immunogenicity efficacy",
  },
  {
    slug: "autoimmunity",
    title: "Autoimmunity",
    category: "Immunology",
    definition: "Immune responses directed against the body's own tissues, caused by failures of self-tolerance.",
    explanation: [
      "Tolerance is enforced centrally (deleting self-reactive lymphocytes in the thymus and bone marrow) and peripherally (for example by regulatory T cells). Genetic susceptibility, notably in HLA genes, combines with environmental triggers to break tolerance.",
      "Examples include type 1 diabetes, rheumatoid arthritis, multiple sclerosis and systemic lupus erythematosus.",
    ],
    keyPoints: ["Central and peripheral tolerance", "Regulatory T cells", "HLA genes influence risk", "Environmental triggers"],
    related: ["adaptive-immunity", "innate-immunity", "gwas"],
    researchQuery: "autoimmune disease immune tolerance",
  },
  // ---------------- Neuroscience
  {
    slug: "action-potential",
    title: "Action potentials",
    category: "Neuroscience",
    definition: "Brief, all-or-nothing electrical signals that travel along a neuron's axon.",
    explanation: [
      "At rest, a neuron's inside is about −70 mV relative to the outside. When depolarisation reaches threshold at the axon hillock, voltage-gated sodium channels open and sodium rushes in; potassium channels then open to repolarise the membrane. Hodgkin and Huxley described this mechanism in the squid giant axon in 1952.",
      "Myelin insulates axons so the signal regenerates only at nodes of Ranvier, greatly increasing conduction speed.",
    ],
    keyPoints: ["Resting potential about −70 mV", "Na⁺ influx then K⁺ efflux", "All-or-nothing", "Saltatory conduction in myelinated axons"],
    related: ["synapse", "neuroplasticity", "membrane-transport"],
    researchQuery: "action potential sodium channel",
    visual: { label: "Fire an action potential in 3D", href: "/visual-lab/?tab=neuron" },
  },
  {
    slug: "synapse",
    title: "Synaptic transmission",
    category: "Neuroscience",
    definition: "Communication between neurons, usually by release of chemical neurotransmitters at a synapse.",
    explanation: [
      "When an action potential reaches the axon terminal, calcium entry triggers vesicles to fuse with the membrane and release neurotransmitter. The transmitter binds receptors on the postsynaptic cell, opening ion channels (fast) or activating signalling cascades (slow).",
      "Glutamate is the main excitatory transmitter in the brain and GABA the main inhibitory one. Many drugs act by changing release, receptor binding or reuptake of transmitters.",
    ],
    keyPoints: ["Ca²⁺-triggered vesicle release", "Ionotropic vs metabotropic receptors", "Glutamate excites, GABA inhibits"],
    related: ["action-potential", "neuroplasticity", "pharmacodynamics"],
    researchQuery: "synaptic transmission neurotransmitter release",
  },
  {
    slug: "neuroplasticity",
    title: "Neuroplasticity",
    category: "Neuroscience",
    definition: "The nervous system's ability to change its connections and function in response to experience, learning or injury.",
    explanation: [
      "At synapses, long-term potentiation (LTP) and long-term depression strengthen or weaken connections; NMDA-type glutamate receptors act as coincidence detectors that trigger these changes. These mechanisms are thought to underlie learning and memory.",
      "Plasticity is greatest in development but persists in adults, contributing to recovery after stroke, although the extent of adult neurogenesis in humans is still debated.",
    ],
    keyPoints: ["LTP and LTD", "NMDA receptors as coincidence detectors", "Greatest in development, present in adults"],
    related: ["synapse", "action-potential", "neurodegeneration"],
    researchQuery: "synaptic plasticity long-term potentiation",
  },
  {
    slug: "neurodegeneration",
    title: "Neurodegeneration",
    category: "Neuroscience",
    definition: "Progressive loss of neurons and their function, as in Alzheimer, Parkinson and Huntington disease and ALS.",
    explanation: [
      "Many neurodegenerative diseases involve misfolded proteins that aggregate: amyloid-β and tau in Alzheimer disease, α-synuclein in Parkinson disease, huntingtin in Huntington disease. Mitochondrial dysfunction, neuroinflammation and impaired protein clearance also contribute.",
      "Which processes are causes and which are consequences is still actively researched, and most treatments manage symptoms rather than stopping progression.",
    ],
    keyPoints: ["Protein misfolding and aggregation", "Neuroinflammation", "Causation still debated", "Few disease-modifying therapies"],
    related: ["protein-folding", "neuroplasticity", "action-potential"],
    researchQuery: "neurodegeneration protein aggregation",
  },
  // ---------------- Cell biology
  {
    slug: "cell-cycle",
    title: "The cell cycle and mitosis",
    category: "Cell biology",
    definition: "The ordered series of events by which a cell duplicates its contents and divides into two daughter cells.",
    explanation: [
      "Interphase comprises G1 (growth), S (DNA synthesis) and G2 (preparation), followed by mitosis (prophase, metaphase, anaphase, telophase) and cytokinesis. Cyclins and cyclin-dependent kinases drive transitions between phases.",
      "Checkpoints, such as the p53-dependent G1 checkpoint and the spindle assembly checkpoint, halt the cycle if DNA is damaged or chromosomes are not attached correctly. Defects in these controls are a hallmark of cancer.",
    ],
    keyPoints: ["G1, S, G2 and M phases", "Cyclin–CDK control", "Checkpoints protect genome integrity", "Loss of control in cancer"],
    related: ["dna-replication", "apoptosis", "organelles"],
    researchQuery: "cell cycle checkpoint regulation",
    visual: { label: "Step through mitosis", href: "/visual-lab/?tab=process" },
  },
  {
    slug: "apoptosis",
    title: "Apoptosis",
    category: "Cell biology",
    definition: "A regulated form of programmed cell death that removes cells without causing inflammation.",
    explanation: [
      "Apoptosis is executed by caspase proteases. The intrinsic pathway is controlled by BCL-2 family proteins at mitochondria, which release cytochrome c; the extrinsic pathway starts when death ligands bind receptors such as Fas.",
      "Apoptosis shapes development (for example separating fingers) and removes damaged cells. Too little contributes to cancer, and too much to degenerative disease.",
    ],
    keyPoints: ["Caspase-mediated", "Intrinsic (mitochondrial) and extrinsic pathways", "Non-inflammatory", "Dysregulated in cancer and degeneration"],
    related: ["cell-cycle", "organelles", "neurodegeneration"],
    researchQuery: "apoptosis caspase BCL-2",
    visual: { label: "View Reactome apoptosis pathways", href: "/visual-lab/?tab=pathway" },
  },
  {
    slug: "organelles",
    title: "Organelles of the eukaryotic cell",
    category: "Cell biology",
    definition: "Membrane-bound compartments that divide labour inside eukaryotic cells.",
    explanation: [
      "The nucleus stores the genome; the endoplasmic reticulum and Golgi apparatus make, modify and ship proteins and lipids; mitochondria produce ATP; lysosomes degrade material; peroxisomes handle fatty-acid oxidation and hydrogen peroxide.",
      "Mitochondria and chloroplasts descend from bacteria engulfed by an ancestral cell (endosymbiosis), which is why they have their own DNA and double membranes.",
    ],
    keyPoints: ["Compartmentalisation", "Secretory pathway: ER → Golgi → membrane", "Endosymbiotic origin of mitochondria"],
    related: ["membrane-transport", "cellular-respiration", "apoptosis"],
    researchQuery: "organelle function eukaryotic cell",
    visual: { label: "Explore a 3D cell", href: "/visual-lab/?tab=cell" },
  },
  {
    slug: "membrane-transport",
    title: "Membrane transport",
    category: "Cell biology",
    definition: "Movement of ions and molecules across lipid membranes by diffusion, channels, carriers and pumps.",
    explanation: [
      "Small non-polar molecules diffuse through the lipid bilayer. Ions and polar molecules need channels (passive, down a gradient) or transporters; primary active transporters such as the Na⁺/K⁺-ATPase use ATP to move ions against their gradients.",
      "The gradients these pumps maintain power secondary transport, nerve signalling and cell volume control.",
    ],
    keyPoints: ["Passive vs active transport", "Channels and carriers", "Na⁺/K⁺-ATPase sets ion gradients"],
    related: ["action-potential", "organelles", "enzymes"],
    researchQuery: "membrane transporter ion channel structure",
  },
  // ---------------- Biochemistry
  {
    slug: "protein-folding",
    title: "Protein structure and folding",
    category: "Biochemistry",
    definition: "How a chain of amino acids folds into a specific three-dimensional shape that determines its function.",
    explanation: [
      "Protein structure is described in four levels: primary (sequence), secondary (α-helices and β-sheets stabilised by hydrogen bonds), tertiary (the 3D fold) and quaternary (assembly of subunits). Anfinsen showed that the sequence contains the information needed to fold.",
      "Experimental structures come from X-ray crystallography, cryo-electron microscopy and NMR. AlphaFold now predicts many structures with high accuracy, though predictions still need experimental confirmation for many uses.",
    ],
    keyPoints: ["Four levels of structure", "Sequence determines fold", "Chaperones assist folding", "Experimental vs predicted structures"],
    related: ["enzymes", "translation", "neurodegeneration"],
    researchQuery: "protein folding structure prediction",
    visual: { label: "View real protein structures", href: "/visual-lab/?tab=protein" },
  },
  {
    slug: "enzymes",
    title: "Enzymes and kinetics",
    category: "Biochemistry",
    definition: "Biological catalysts, mostly proteins, that speed up reactions by lowering their activation energy.",
    explanation: [
      "Substrates bind an enzyme's active site, where the arrangement of residues stabilises the transition state. Michaelis–Menten kinetics describe how reaction rate depends on substrate concentration, characterised by Vmax and Km.",
      "Inhibitors can compete with the substrate or bind elsewhere (allosteric), and many drugs are enzyme inhibitors.",
    ],
    keyPoints: ["Lower activation energy", "Km and Vmax", "Competitive and allosteric inhibition"],
    related: ["protein-folding", "cellular-respiration", "pharmacodynamics"],
    researchQuery: "enzyme kinetics catalytic mechanism",
  },
  {
    slug: "cellular-respiration",
    title: "Cellular respiration",
    category: "Biochemistry",
    definition: "The metabolic pathways that oxidise nutrients to produce ATP.",
    explanation: [
      "Glycolysis in the cytosol splits glucose into pyruvate, yielding a small amount of ATP. In mitochondria, the citric acid cycle oxidises acetyl-CoA, and the electron transport chain uses the resulting NADH and FADH₂ to pump protons; ATP synthase uses the proton gradient to make ATP (oxidative phosphorylation).",
      "Complete oxidation of one glucose yields roughly 30–32 ATP in modern estimates, lower than older textbook values of 36–38.",
    ],
    keyPoints: ["Glycolysis → citric acid cycle → oxidative phosphorylation", "Chemiosmosis drives ATP synthase", "About 30–32 ATP per glucose"],
    related: ["organelles", "enzymes", "membrane-transport"],
    researchQuery: "mitochondrial oxidative phosphorylation",
    visual: { label: "View the glycolysis pathway", href: "/visual-lab/?tab=pathway" },
  },
  {
    slug: "pharmacodynamics",
    title: "Pharmacokinetics and pharmacodynamics",
    category: "Biochemistry",
    definition: "Pharmacokinetics describes what the body does to a drug; pharmacodynamics describes what the drug does to the body.",
    explanation: [
      "Pharmacokinetics covers absorption, distribution, metabolism (often by liver cytochrome P450 enzymes) and excretion, which together determine concentration over time and half-life. Pharmacodynamics relates concentration to effect through receptor binding, potency (EC₅₀) and efficacy.",
      "Variation between people, for example in drug-metabolising genes, can change both. This is general background, not guidance for any individual's medication.",
    ],
    keyPoints: ["ADME", "Half-life", "Potency vs efficacy", "Pharmacogenomics"],
    related: ["enzymes", "synapse", "clinical-trials"],
    researchQuery: "pharmacokinetics pharmacodynamics modelling",
  },
  // ---------------- Microbiology
  {
    slug: "bacteria",
    title: "Bacteria",
    category: "Microbiology",
    definition: "Single-celled prokaryotes without a nucleus, found in every environment and in vast numbers in and on the human body.",
    explanation: [
      "Bacteria are classified by shape, Gram staining (reflecting cell-wall structure) and, increasingly, by genome sequence. They exchange genes horizontally through plasmids, transduction and transformation, which spreads traits such as antibiotic resistance.",
      "Most bacteria are harmless or beneficial; a minority cause disease through toxins or invasion.",
    ],
    keyPoints: ["Prokaryotic cell structure", "Gram-positive vs Gram-negative walls", "Horizontal gene transfer"],
    related: ["antimicrobial-resistance", "microbiome", "innate-immunity"],
    researchQuery: "bacterial physiology pathogenesis",
  },
  {
    slug: "viruses",
    title: "Viruses",
    category: "Microbiology",
    definition: "Infectious particles made of nucleic acid in a protein coat that can only replicate inside host cells.",
    explanation: [
      "Viruses carry DNA or RNA genomes and are grouped by the Baltimore classification according to how they make mRNA. A typical life cycle has attachment, entry, uncoating, replication, assembly and release.",
      "RNA viruses mutate quickly because their polymerases lack proofreading (coronaviruses are a partial exception), allowing rapid evolution of variants.",
    ],
    keyPoints: ["Obligate intracellular parasites", "DNA or RNA genomes", "Baltimore classification", "High mutation rates in RNA viruses"],
    related: ["vaccines", "innate-immunity", "bacteria"],
    researchQuery: "viral replication host interaction",
  },
  {
    slug: "antimicrobial-resistance",
    title: "Antimicrobial resistance",
    category: "Microbiology",
    definition: "The ability of microbes to survive drugs that once killed them or stopped their growth.",
    explanation: [
      "Resistance arises by mutation or by acquiring genes, for example for β-lactamases that destroy penicillins, efflux pumps or altered drug targets. Antibiotic use selects for resistant strains, and horizontal gene transfer spreads resistance between species.",
      "WHO identifies antimicrobial resistance as a major global public-health threat, driving research into new antibiotics, phage therapy and stewardship.",
    ],
    keyPoints: ["Mutation and gene acquisition", "Selection by antibiotic use", "Global health priority"],
    related: ["bacteria", "microbiome", "clinical-trials"],
    researchQuery: "antimicrobial resistance mechanisms",
  },
  {
    slug: "microbiome",
    title: "The human microbiome",
    category: "Microbiology",
    definition: "The communities of bacteria, archaea, fungi and viruses living in and on the human body, and their collective genes.",
    explanation: [
      "Gut microbes ferment dietary fibre into short-chain fatty acids, train the immune system and protect against pathogens. Composition is studied mainly by sequencing 16S rRNA genes or whole metagenomes.",
      "Many disease associations are correlational; establishing causation requires interventional and mechanistic studies, and results often differ between cohorts.",
    ],
    keyPoints: ["Metabolic and immune functions", "16S and metagenomic sequencing", "Association is not causation"],
    related: ["bacteria", "innate-immunity", "study-design"],
    researchQuery: "gut microbiome host health",
  },
  // ---------------- Research methods
  {
    slug: "study-design",
    title: "Study designs and the hierarchy of evidence",
    category: "Research methods",
    definition: "The way a study is set up, which determines what kinds of conclusions it can support.",
    explanation: [
      "Observational designs (cross-sectional, case–control, cohort) can reveal associations but are vulnerable to confounding. Randomised controlled trials balance known and unknown confounders and are the strongest single design for testing interventions. Systematic reviews and meta-analyses combine studies, but are only as good as the studies they include.",
      "Laboratory and animal studies are essential for mechanisms but may not translate to humans.",
    ],
    keyPoints: ["Observational vs experimental", "Confounding", "Randomisation", "Systematic reviews and meta-analysis"],
    related: ["clinical-trials", "statistics-basics", "gwas"],
    researchQuery: "study design evidence hierarchy",
  },
  {
    slug: "clinical-trials",
    title: "Clinical trial phases",
    category: "Research methods",
    definition: "The staged process for testing a medical intervention in people.",
    explanation: [
      "Phase 1 trials test safety and dosing in small groups; phase 2 explores efficacy and side effects; phase 3 compares the intervention with standard care in large populations; phase 4 monitors after approval. Registration on public registries such as ClinicalTrials.gov is required by many journals and regulators.",
      "A registered or ongoing trial does not show that a treatment works. Many interventions fail in phase 2 or 3.",
    ],
    keyPoints: ["Phases 1–4", "Randomisation and blinding", "Registration ≠ evidence of benefit"],
    related: ["study-design", "statistics-basics", "pharmacodynamics"],
    researchQuery: "clinical trial methodology",
  },
  {
    slug: "statistics-basics",
    title: "Reading statistics in papers",
    category: "Research methods",
    definition: "Key statistical quantities used to report results: p-values, confidence intervals, effect sizes, odds and hazard ratios.",
    explanation: [
      "A p-value is the probability of observing data at least as extreme as the result if there were truly no effect; it is not the probability that the hypothesis is true. A 95% confidence interval gives a range of effect sizes compatible with the data under the model.",
      "Effect size matters more than significance: a tiny but statistically significant difference may be clinically irrelevant. Relative risks can sound larger than absolute risk differences.",
    ],
    keyPoints: ["What a p-value is and is not", "Confidence intervals", "Effect size and absolute risk", "Multiple-testing corrections"],
    related: ["study-design", "gwas", "clinical-trials"],
    researchQuery: "p-value interpretation confidence interval",
  },
];

export function topicBySlug(slug: string) {
  return TOPICS.find((t) => t.slug === slug);
}
