import { createFileRoute } from "@tanstack/react-router"
import {
  DocumentView,
  prepareDocument,
} from "@/components/content/document-view"
import { requireDocument } from "@/lib/content/catalog"
import { readGardenSearch } from "@/lib/garden"
import { documentHead } from "@/lib/metadata"

/** The address holds the place, season and hour, so a view can be shared. */
export const Route = createFileRoute("/garden")({
  validateSearch: readGardenSearch,
  loader: () => prepareDocument(requireDocument("/garden/")),
  head: ({ loaderData }) => (loaderData ? documentHead(loaderData) : {}),
  component: GardenPage,
})
function GardenPage() {
  return <DocumentView document={Route.useLoaderData()} />
}
