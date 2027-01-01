import Link from "next/link";
import { PageHead } from "@/components/ui";
export default function NotFound() {
  return <PageHead title="Burada kimse yok" art={{ id: "Teemo" }} action={<Link href="/" className="button primary">Ana sayfa</Link>}>Sayfa taşınmış ya da kaldırılmış olabilir.</PageHead>;
}
