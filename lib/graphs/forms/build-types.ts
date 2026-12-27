import type { Line } from "@/components/graphs/draw/scene";
import type {
  Around,
  Checked,
  Copied,
  Fault,
  Form,
  Graph,
  Made,
  Material,
  Offer,
  Paper,
  Readout,
  Scene,
  Shade,
  Sheet,
  Table,
  Told,
  Vouched,
} from "./types";

/** One of the three pictures of forms/build.ts. It is handed the form it belongs to, since `finish` and a press ask that for everything. */
export type Part = {
  offers(t: Table, m: Material): Offer[];
  fromFile(f: Form, t: Table, told: Told, m: Material): Made;
  draw(s: Scene, f: Form, g: Graph): void;
  tile(s: Scene, f: Form, g: Graph): void;
  facts(g: Graph): Vouched[];
  count(g: Graph, short: boolean): string;
  speak(g: Graph): string;
  table(g: Graph): Sheet;
  press(g: Graph, k: number): Readout;
  own(g: Graph): string;
  means(g: Graph, a: Around): Fault[];
  holds(t: Table, m: Material, p: Copied): boolean;
};
export type { Around, Checked, Copied, Fault, Form, Graph, Line, Made, Material, Offer, Paper, Readout, Scene, Shade, Sheet, Table, Told, Vouched };
