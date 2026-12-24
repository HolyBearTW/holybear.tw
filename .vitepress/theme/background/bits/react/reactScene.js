import { defineComponent, h, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'

// Let React own the canvas and its effect cleanup while Vue owns the host.
export function reactScene(Scene, sceneProps = lightMode => ({ lightMode })) {
  return defineComponent({
    props: { lightMode: Boolean },
    setup(props) {
      const host = ref(null)
      let root
      function renderScene() {
        root?.render(createElement(Scene, sceneProps(props.lightMode)))
      }
      onMounted(() => {
        root = createRoot(host.value)
        renderScene()
      })
      watch(() => props.lightMode, renderScene)
      onBeforeUnmount(() => {
        root?.unmount()
        root = null
      })
      return () => h('div', {
        ref: host,
        class: 'hb-react-scene',
        style: { width: '100%', height: '100%', pointerEvents: 'none' },
        'aria-hidden': 'true'
      })
    }
  })
}
