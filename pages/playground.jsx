import { FontSite, getStaticProps } from './index';

export default function PlaygroundPage(props) {
  return <FontSite {...props} view="playground" />;
}

export { getStaticProps };
