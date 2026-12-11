import { FontSite, getServerSideProps } from './index';

export default function PlaygroundPage(props) {
  return <FontSite {...props} view="playground" />;
}

export { getServerSideProps };
