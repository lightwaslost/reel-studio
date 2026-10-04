import Editor from "./editor";

export default async function Page({ params }) {
  const { slug } = await params;
  return <Editor slug={slug} />;
}
