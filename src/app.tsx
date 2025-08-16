/* eslint-disable @typescript-eslint/no-explicit-any */
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import axios from "axios"
import { useEffect, useRef, useState } from "react"
import DeckList from "./components/deck-list"

export interface Card {
  id: string
  name: string
  img: string
  count: number
  rarity: string
}

export interface Deck {
  id: string
  totalCards: number
  heroCard: Card
  cardsByRarity: {
    COMMON: number
    RARE: number
    UNIQUE: number
  }
  cards: Card[]
}

const fetchDeck = async (deck: string) => {
  const ALTERED_API_URL = "https://api.altered.gg"
  const deckResponse = await axios.get(`${ALTERED_API_URL}/deck_user_lists/${deck}`)
  const data = deckResponse.data
  if (!data) {
    throw new Error("Deck not found")
  }
  const deckData: Deck = {
    id: data.id,
    totalCards: data.cardQuantity,
    heroCard: {
      id: data.alterator.id,
      name: data.alterator.name,
      img: data.alterator.imagePath,
      count: 1,
      rarity: data.alterator.rarity.reference
    },
    cardsByRarity: {
      COMMON: data.cardsByRarityData.find((v: any) => v[0] === "Common")?.[1] || 0,
      RARE: data.cardsByRarityData.find((v: any) => v[0] === "Rare")?.[1] || 0,
      UNIQUE: data.cardsByRarityData.find((v: any) => v[0] === "Unique")?.[1] || 0,
    },
    cards: [
      ...data.deckCardsByType.character.deckUserListCard.map((card: any) => ({
        id: card.card.id,
        name: card.card.name,
        img: card.card.imagePath,
        count: card.quantity,
        rarity: card.card.rarity.reference
      })),
      ...data.deckCardsByType.spell.deckUserListCard.map((card: any) => ({
        id: card.card.id,
        name: card.card.name,
        img: card.card.imagePath,
        count: card.quantity,
        rarity: card.card.rarity.reference
      })),
      ...data.deckCardsByType.permanent.deckUserListCard.map((card: any) => ({
        id: card.card.id,
        name: card.card.name,
        img: card.card.imagePath,
        count: card.quantity,
        rarity: card.card.rarity.reference
      })),
    ]
  }
  return deckData
}

export default function App() {
  const [deck1, setDeck1] = useState("")
  const [deck2, setDeck2] = useState("")
  const [deck1Data, setDeck1Data] = useState<Deck | null>(null)
  const [deck2Data, setDeck2Data] = useState<Deck | null>(null)
  const [focusedCard, setFocusedCard] = useState<Card | null>(null)
  const [background, setBackground] = useState<string | null>(null)
  const wsRef = useRef<WebSocket | null>(null)

  const tokenFromQuery = new URLSearchParams(window.location.search).get("token")

  useEffect(() => {
    axios.get(`${import.meta.env.VITE_WORKER_HOST ? `https://${import.meta.env.VITE_WORKER_HOST}/api/${tokenFromQuery}/last-card` : `http://localhost:8787/api/${tokenFromQuery}/last-card`}`)
      .then((response) => {
        const data = response.data
        if (data && data.card) {
          setFocusedCard(data.card)
        }
      })
      .catch((error) => {
        console.error("Error fetching last card:", error)
      })
    axios.get(`${import.meta.env.VITE_WORKER_HOST ? `https://${import.meta.env.VITE_WORKER_HOST}/api/${tokenFromQuery}/last-background` : `http://localhost:8787/api/${tokenFromQuery}/last-background`}`)
      .then((response) => {
        const data = response.data
        if (data && data.backgroundColor) {
          setBackground(data.backgroundColor)
        }
      })
      .catch((error) => {
        console.error("Error fetching last background:", error)
      })
  }, [tokenFromQuery])

  useEffect(() => {
    const ws = new WebSocket(import.meta.env.VITE_WORKER_HOST ? `wss://${import.meta.env.VITE_WORKER_HOST}/${tokenFromQuery}` : "ws://localhost:8787/")
    wsRef.current = ws

    ws.onopen = () => {
      console.log("WebSocket connection opened")
    }

    ws.onclose = () => {
      console.log("WebSocket connection closed")
    }

    ws.onerror = (error) => {
      console.error("WebSocket error:", error)
    }

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data)
      if (data.type === "card") {
        setFocusedCard(data.card)
      }
      else if (data.type === "background") {
        setBackground(data.backgroundColor)
      } else if (data.type === "clear") {
        setFocusedCard(null)
      }
    }

    return () => {
      ws.close()
    }
  }, [tokenFromQuery])

  const handleDecksSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!deck1 || !deck2) {
      alert("Please enter both decks")
      return
    }
    fetchDeck(deck1)
      .then((data) => {
        console.log("Deck 1 data:", data)
        setDeck1Data(data)
      })
      .catch((error) => {
        console.error("Error fetching deck 1:", error)
      })
    fetchDeck(deck2)
      .then((data) => {
        console.log("Deck 2 data:", data)
        setDeck2Data(data)
      })
      .catch((error) => {
        console.error("Error fetching deck 2:", error)
      }
    )
  }

  const handleCardClick = (card: Card) => {
    setFocusedCard(card)
    if (wsRef.current) {
      wsRef.current.send(JSON.stringify({
        type: "card",
        card
      }))
    }
  }

  return (
    <div className="min-h-screen bg-zinc-700 flex items-center justify-center w-full">
      <div className="flex w-full gap-4 p-4">
        <Card className="flex-1">
          <CardHeader>
            <h1 className="text-2xl text-white">Players Decks</h1>
          </CardHeader>
          <CardContent>
            <form className="flex flex-col gap-4" onSubmit={handleDecksSubmit}>
              <div className="flex flex-col gap-4">
                <Label htmlFor="deck_1">
                  Player 1 Deck
                </Label>
                <Input
                  type="text"
                  id="deck_1"
                  value={deck1}
                  onChange={(e) => setDeck1(e.target.value)}
                  required
                />
              </div>
              <div className="flex flex-col gap-4">
                <Label htmlFor="deck_2">
                  Player 2 Deck
                </Label>
                <Input
                  type="text"
                  id="deck_2"
                  value={deck2}
                  onChange={(e) => setDeck2(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="cursor-pointer">Submit</Button>
              <div className="flex flex-col gap-4">
                <Label htmlFor="background">
                  Background Color
                </Label>
                <Input
                  type="color"
                  id="background"
                  value={background || '#000000'}
                  onChange={(e) => {
                    setBackground(e.target.value)
                  }}
                />
                <Button
                  type="button"
                  className="cursor-pointer"
                  onClick={() => {
                    if (wsRef.current) {
                      wsRef.current.send(JSON.stringify({ type: "background", backgroundColor: background }))
                    }
                  }}
                >
                  Set Background Color
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
        <Card className="flex-1">
          <CardHeader>
            <h1 className="text-2xl text-white">Decks</h1>
            <p className="text-sm text-zinc-400">Click on a card to view it</p>
            {focusedCard && (
              <button
                className="text-sm text-red-500 hover:text-red-400 cursor-pointer"
                onClick={() => {
                  setFocusedCard(null)
                  if (wsRef.current) {
                    wsRef.current.send(JSON.stringify({ type: "clear" }))
                  }
                }}
              >
                Clear
              </button>
            )}
          </CardHeader>
          <CardContent className="flex flex-col gap-2 overflow-scroll max-h-[calc(100vh-200px)]">
            {deck1Data && (
              <div className="flex flex-col gap-0">
                <h2 className="text-sm font-bold">Deck 1</h2>
                <p className="text-xs mb-2 flex items-center gap-1">
                  <span>Total Cards: {deck1Data.totalCards}</span>
                  <span>-</span>
                  <span className="text-zinc-500">{deck1Data.cardsByRarity.COMMON}</span>
                  <span>/</span>
                  <span className="text-blue-500">{deck1Data.cardsByRarity.RARE}</span>
                  <span>/</span>
                  <span className="text-yellow-500">{deck1Data.cardsByRarity.UNIQUE}</span>
                </p>
                <li className="flex items-center gap-2 border p-1 text-xs rounded mb-2" onClick={() => handleCardClick(deck1Data.heroCard)}>
                  <span
                    className={`inline-block w-3 h-3 rounded-full ${
                      deck1Data.heroCard.rarity === "COMMON"
                        ? "bg-zinc-500"
                        : deck1Data.heroCard.rarity === "RARE"
                        ? "bg-blue-500"
                        : deck1Data.heroCard.rarity === "UNIQUE"
                        ? "bg-yellow-400"
                        : "bg-gray-400"
                    }`}
                  />
                  <span>{deck1Data.heroCard.name}</span>
                  <span>x{deck1Data.heroCard.count}</span>
                </li>
                <DeckList deck={deck1Data} onCardClick={handleCardClick} selectedId={focusedCard?.id} />
              </div>
            )}
            <hr className="my-2" />
            {deck2Data && (
              <div className="flex flex-col gap-0">
                <h2 className="text-sm font-bold">Deck 2</h2>
                <p className="text-xs mb-2 flex items-center gap-1">
                  <span>Total Cards: {deck2Data.totalCards}</span>
                  <span>-</span>
                  <span className="text-zinc-500">{deck2Data.cardsByRarity.COMMON}</span>
                  <span>/</span>
                  <span className="text-blue-500">{deck2Data.cardsByRarity.RARE}</span>
                  <span>/</span>
                  <span className="text-yellow-500">{deck2Data.cardsByRarity.UNIQUE}</span>
                </p>
                <li className="flex items-center gap-2 border p-1 text-xs rounded mb-2" onClick={() => handleCardClick(deck2Data.heroCard)}>
                  <span
                    className={`inline-block w-3 h-3 rounded-full ${
                      deck2Data.heroCard.rarity === "COMMON"
                        ? "bg-zinc-500"
                        : deck2Data.heroCard.rarity === "RARE"
                        ? "bg-blue-500"
                        : deck2Data.heroCard.rarity === "UNIQUE"
                        ? "bg-yellow-400"
                        : "bg-gray-400"
                    }`}
                  />
                  <span>{deck2Data.heroCard.name}</span>
                  <span>x{deck2Data.heroCard.count}</span>
                </li>
                <DeckList deck={deck2Data} onCardClick={handleCardClick} selectedId={focusedCard?.id} />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}