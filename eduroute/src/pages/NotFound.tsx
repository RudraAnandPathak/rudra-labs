import { Link } from "react-router-dom";
import { EmptyState, PageHeader } from "../components/ui";
export default function NotFound() {
  return (<><PageHeader title="Page not found" /><EmptyState title="That page does not exist" action={<Link className="btn btn-primary" to="/">Go to overview</Link>}>The link may be mistyped or from an older version of EduRoute.</EmptyState></>);
}
