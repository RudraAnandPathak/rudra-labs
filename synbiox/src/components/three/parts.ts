export const CELL_PARTS = {
  membrane: { label: "Plasma membrane", text: "A phospholipid bilayer with embedded proteins that controls what enters and leaves the cell and carries receptors for signals." },
  nucleus: { label: "Nucleus", text: "Encloses the genome in a double membrane (the nuclear envelope). Transcription of DNA into RNA happens here; nuclear pores regulate traffic to the cytoplasm." },
  nucleolus: { label: "Nucleolus", text: "A dense region inside the nucleus where ribosomal RNA is transcribed and ribosome subunits are assembled." },
  mitochondria: { label: "Mitochondria", text: "Produce most of the cell's ATP through oxidative phosphorylation. They contain their own small circular genome (mtDNA)." },
  er: { label: "Endoplasmic reticulum", text: "Rough ER (studded with ribosomes) folds and modifies secreted and membrane proteins; smooth ER makes lipids and stores calcium." },
  golgi: { label: "Golgi apparatus", text: "Stacks of flattened membranes that further modify, sort and package proteins and lipids into vesicles." },
  lysosome: { label: "Lysosomes", text: "Acidic vesicles containing hydrolytic enzymes that break down macromolecules, damaged organelles and engulfed material." },
  ribosomes: { label: "Ribosomes", text: "Molecular machines that translate messenger RNA into protein, free in the cytosol or bound to the rough ER." },
} as const;
export type CellPart = keyof typeof CELL_PARTS;

export const NEURON_PARTS = {
  dendrites: { label: "Dendrites", text: "Branched extensions that receive synaptic inputs from other neurons and pass graded electrical signals toward the cell body." },
  soma: { label: "Cell body (soma)", text: "Contains the nucleus and most organelles; integrates incoming signals. If the summed input at the axon hillock reaches threshold, an action potential fires." },
  hillock: { label: "Axon hillock", text: "The junction between soma and axon, with a high density of voltage-gated sodium channels, where action potentials usually start." },
  axon: { label: "Axon", text: "Carries action potentials away from the soma, sometimes over a metre in humans." },
  myelin: { label: "Myelin sheath", text: "Layers of glial membrane (Schwann cells or oligodendrocytes) that insulate the axon and speed conduction." },
  nodes: { label: "Nodes of Ranvier", text: "Gaps in the myelin where the signal is regenerated, so it 'jumps' between nodes (saltatory conduction)." },
  terminals: { label: "Axon terminals", text: "Release neurotransmitters into synapses when the action potential arrives, signalling to the next cell." },
} as const;
export type NeuronPart = keyof typeof NEURON_PARTS;

